package app

import (
	"bytes"
	"encoding/json"
	"image"
	"image/png"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strconv"
	"testing"
	"time"
)

func testServer(t *testing.T) (*Store, *Server) {
	t.Helper()
	store, err := OpenStore(filepath.Join(t.TempDir(), "portfolio.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = store.DB.Close() })
	hash, err := hashPassword("secure-password-for-tests")
	if err != nil {
		t.Fatal(err)
	}
	if err := store.EnsureAdmin(t.Context(), "admin", hash); err != nil {
		t.Fatal(err)
	}
	return store, NewServer(Config{FrontendOrigin: "http://localhost:3020"}, store, nil)
}

func TestSaveProjectRequiresCoverToPublish(t *testing.T) {
	store, _ := testServer(t)
	project := Project{Slug: "cover-required", RouteSlug: "cover-required", Title: "Cover Required", Client: "Test", Status: "published"}
	if err := store.SaveProject(t.Context(), &project); err == nil || err.Error() != "cover image is required before publishing" {
		t.Fatalf("publishing without cover error = %v", err)
	}

	project.Status = "draft"
	if err := store.SaveProject(t.Context(), &project); err != nil {
		t.Fatal(err)
	}
	project.Status = "published"
	if err := store.SaveProject(t.Context(), &project); err == nil {
		t.Fatal("draft was published without a cover")
	}
	project.Status = "draft"
	project.CoverImage = "/portfolio-api/media/projects/1/cover/cover.png"
	if err := store.SaveProject(t.Context(), &project); err != nil {
		t.Fatal(err)
	}
	project.Status = "published"
	if err := store.SaveProject(t.Context(), &project); err != nil {
		t.Fatal(err)
	}
	project.CoverImage = ""
	if err := store.SaveProject(t.Context(), &project); err == nil {
		t.Fatal("published cover was removed")
	}
}

func TestLegacyPublishedProjectWithoutCoverRemainsEditable(t *testing.T) {
	store, _ := testServer(t)
	project := Project{Slug: "legacy-no-cover", RouteSlug: "legacy-no-cover", Title: "Legacy", Client: "Test", Status: "draft"}
	if err := store.SaveProject(t.Context(), &project); err != nil {
		t.Fatal(err)
	}
	if _, err := store.DB.ExecContext(t.Context(), `UPDATE projects SET status='published' WHERE id=?`, project.ID); err != nil {
		t.Fatal(err)
	}

	project, err := store.GetProject(t.Context(), project.ID, false, true)
	if err != nil {
		t.Fatal(err)
	}
	project.Title = "Legacy updated"
	if err := store.SaveProject(t.Context(), &project); err != nil {
		t.Fatalf("legacy project edit failed: %v", err)
	}
	updated, err := store.GetProject(t.Context(), project.ID, false, true)
	if err != nil {
		t.Fatal(err)
	}
	if updated.Status != "published" || updated.Title != "Legacy updated" || updated.CoverImage != "" {
		t.Fatalf("legacy project changed unexpectedly: %#v", updated)
	}
}

func TestAdminProjectListIncludesMediaCount(t *testing.T) {
	store, _ := testServer(t)
	project := Project{Slug: "media-count-test", RouteSlug: "media-count-test", Title: "Media Count", Client: "Test", Status: "draft"}
	if err := store.SaveProject(t.Context(), &project); err != nil {
		t.Fatal(err)
	}
	for _, key := range []string{"cover/test.jpg", "gallery/test.jpg"} {
		if _, err := store.DB.Exec(`INSERT INTO project_media(project_id,media_type,storage_key,original_filename,mime_type,file_size) VALUES(?,?,?,?,?,?)`, project.ID, "gallery", key, "test.jpg", "image/jpeg", 10); err != nil {
			t.Fatal(err)
		}
	}

	projects, err := store.ListProjects(t.Context(), true)
	if err != nil {
		t.Fatal(err)
	}
	if len(projects) != 1 || projects[0].MediaCount != 2 {
		t.Fatalf("admin media count = %#v, want 2", projects)
	}
}

func TestOrderMediaRejectsStaleOrMixedListsAndReordersCompleteType(t *testing.T) {
	store, server := testServer(t)
	project := Project{Slug: "media-order-test", RouteSlug: "media-order-test", Title: "Media Order", Client: "Test", Status: "draft"}
	if err := store.SaveProject(t.Context(), &project); err != nil {
		t.Fatal(err)
	}
	insertMedia := func(mediaType, filename string) int64 {
		t.Helper()
		result, err := store.DB.ExecContext(t.Context(), `INSERT INTO project_media(project_id,media_type,storage_key,original_filename,mime_type,file_size) VALUES(?,?,?,?,?,?)`, project.ID, mediaType, mediaType+"/"+filename, filename, "image/png", 10)
		if err != nil {
			t.Fatal(err)
		}
		id, err := result.LastInsertId()
		if err != nil {
			t.Fatal(err)
		}
		return id
	}
	firstID := insertMedia("gallery", "first.png")
	secondID := insertMedia("gallery", "second.png")
	deckID := insertMedia("deck", "slide.png")

	login := httptest.NewRecorder()
	server.Handler().ServeHTTP(login, httptest.NewRequest(http.MethodPost, "/api/v1/admin/auth/login", bytes.NewBufferString(`{"username":"admin","password":"secure-password-for-tests"}`)))
	if login.Code != http.StatusOK {
		t.Fatalf("login status: %d %s", login.Code, login.Body.String())
	}
	var session struct {
		CSRFToken string `json:"csrfToken"`
	}
	if err := json.Unmarshal(login.Body.Bytes(), &session); err != nil {
		t.Fatal(err)
	}
	cookie := login.Result().Cookies()[0]
	sendOrder := func(ids ...int64) *httptest.ResponseRecorder {
		t.Helper()
		body, err := json.Marshal(map[string][]int64{"ids": ids})
		if err != nil {
			t.Fatal(err)
		}
		request := httptest.NewRequest(http.MethodPut, "/api/v1/admin/projects/"+strconv.FormatInt(project.ID, 10)+"/media/order", bytes.NewReader(body))
		request.Header.Set("X-CSRF-Token", session.CSRFToken)
		request.AddCookie(cookie)
		response := httptest.NewRecorder()
		server.Handler().ServeHTTP(response, request)
		return response
	}
	sendMove := func(mediaID int64, targetIndex int) *httptest.ResponseRecorder {
		t.Helper()
		body, err := json.Marshal(map[string]any{"mediaId": mediaID, "targetIndex": targetIndex})
		if err != nil {
			t.Fatal(err)
		}
		request := httptest.NewRequest(http.MethodPut, "/api/v1/admin/projects/"+strconv.FormatInt(project.ID, 10)+"/media/order", bytes.NewReader(body))
		request.Header.Set("X-CSRF-Token", session.CSRFToken)
		request.AddCookie(cookie)
		response := httptest.NewRecorder()
		server.Handler().ServeHTTP(response, request)
		return response
	}

	if response := sendOrder(firstID); response.Code != http.StatusConflict {
		t.Fatalf("stale order status = %d, want %d: %s", response.Code, http.StatusConflict, response.Body.String())
	}
	if response := sendOrder(firstID, deckID); response.Code != http.StatusBadRequest {
		t.Fatalf("mixed order status = %d, want %d: %s", response.Code, http.StatusBadRequest, response.Body.String())
	}
	if response := sendOrder(secondID, firstID); response.Code != http.StatusOK {
		t.Fatalf("valid order status = %d, want %d: %s", response.Code, http.StatusOK, response.Body.String())
	}
	if response := sendMove(firstID, 0); response.Code != http.StatusOK {
		t.Fatalf("move status = %d, want %d: %s", response.Code, http.StatusOK, response.Body.String())
	}
	var firstOrder, secondOrder int
	if err := store.DB.QueryRowContext(t.Context(), `SELECT sort_order FROM project_media WHERE id=?`, firstID).Scan(&firstOrder); err != nil {
		t.Fatal(err)
	}
	if err := store.DB.QueryRowContext(t.Context(), `SELECT sort_order FROM project_media WHERE id=?`, secondID).Scan(&secondOrder); err != nil {
		t.Fatal(err)
	}
	if firstOrder != 0 || secondOrder != 1 {
		t.Fatalf("saved sort order = (%d, %d), want (0, 1)", firstOrder, secondOrder)
	}
}

func TestCoverUploadReturnsErrorAndCleansUpWhenProjectLinkFails(t *testing.T) {
	store, _ := testServer(t)
	storage := newFakeObjectStore()
	server := NewServer(Config{FrontendOrigin: "http://localhost:3020"}, store, storage)
	project := Project{Slug: "cover-upload-test", RouteSlug: "cover-upload-test", Title: "Cover Upload", Client: "Test", Status: "draft"}
	if err := store.SaveProject(t.Context(), &project); err != nil {
		t.Fatal(err)
	}
	if _, err := store.DB.Exec(`CREATE TRIGGER reject_cover_link BEFORE UPDATE OF cover_image ON projects
WHEN NEW.cover_image <> OLD.cover_image
BEGIN SELECT RAISE(ABORT, 'simulated cover link failure'); END`); err != nil {
		t.Fatal(err)
	}

	login := httptest.NewRecorder()
	server.Handler().ServeHTTP(login, httptest.NewRequest(http.MethodPost, "/api/v1/admin/auth/login", bytes.NewBufferString(`{"username":"admin","password":"secure-password-for-tests"}`)))
	if login.Code != http.StatusOK {
		t.Fatalf("login status: %d %s", login.Code, login.Body.String())
	}
	var session struct {
		CSRFToken string `json:"csrfToken"`
	}
	if err := json.Unmarshal(login.Body.Bytes(), &session); err != nil {
		t.Fatal(err)
	}
	cookies := login.Result().Cookies()
	if len(cookies) != 1 {
		t.Fatal("missing session cookie")
	}

	var body bytes.Buffer
	form := multipart.NewWriter(&body)
	if err := form.WriteField("mediaType", "cover"); err != nil {
		t.Fatal(err)
	}
	imageFile, err := form.CreateFormFile("file", "cover.png")
	if err != nil {
		t.Fatal(err)
	}
	if err := png.Encode(imageFile, image.NewRGBA(image.Rect(0, 0, 2, 2))); err != nil {
		t.Fatal(err)
	}
	if err := form.Close(); err != nil {
		t.Fatal(err)
	}

	request := httptest.NewRequest(http.MethodPost, "/api/v1/admin/projects/"+strconv.FormatInt(project.ID, 10)+"/media", &body)
	request.Header.Set("Content-Type", form.FormDataContentType())
	request.Header.Set("X-CSRF-Token", session.CSRFToken)
	request.AddCookie(cookies[0])
	response := httptest.NewRecorder()
	server.Handler().ServeHTTP(response, request)
	if response.Code != http.StatusInternalServerError {
		t.Fatalf("upload status = %d, want %d: %s", response.Code, http.StatusInternalServerError, response.Body.String())
	}

	var mediaCount int
	if err := store.DB.QueryRow(`SELECT COUNT(*) FROM project_media WHERE project_id=?`, project.ID).Scan(&mediaCount); err != nil {
		t.Fatal(err)
	}
	if mediaCount != 0 || storage.count() != 0 {
		t.Fatalf("failed cover upload was not cleaned up: media rows=%d stored objects=%d", mediaCount, storage.count())
	}
	savedProject, err := store.GetProject(t.Context(), project.ID, false, true)
	if err != nil {
		t.Fatal(err)
	}
	if savedProject.CoverImage != "" {
		t.Fatalf("failed cover upload changed project cover: %q", savedProject.CoverImage)
	}
}

func TestCoverReplacementRollsBackWhenProjectLinkFails(t *testing.T) {
	store, _ := testServer(t)
	storage := newFakeObjectStore()
	server := NewServer(Config{FrontendOrigin: "http://localhost:3020"}, store, storage)
	project := Project{
		Slug: "cover-replace-test", RouteSlug: "cover-replace-test", Title: "Cover Replace", Client: "Test",
		Status: "draft", CoverImage: "/portfolio-api/media/projects/1/cover/original.png",
	}
	if err := store.SaveProject(t.Context(), &project); err != nil {
		t.Fatal(err)
	}
	project.Status = "published"
	if err := store.SaveProject(t.Context(), &project); err != nil {
		t.Fatal(err)
	}
	oldKey := "projects/1/cover/original.png"
	result, err := store.DB.ExecContext(t.Context(), `INSERT INTO project_media(project_id,media_type,storage_key,original_filename,mime_type,file_size) VALUES(?,?,?,?,?,?)`, project.ID, "cover", oldKey, "original.png", "image/png", 10)
	if err != nil {
		t.Fatal(err)
	}
	mediaID, err := result.LastInsertId()
	if err != nil {
		t.Fatal(err)
	}
	if _, err := store.DB.ExecContext(t.Context(), `CREATE TRIGGER reject_cover_replace BEFORE UPDATE OF cover_image ON projects
WHEN NEW.cover_image <> OLD.cover_image
BEGIN SELECT RAISE(ABORT, 'simulated cover link failure'); END`); err != nil {
		t.Fatal(err)
	}

	login := httptest.NewRecorder()
	server.Handler().ServeHTTP(login, httptest.NewRequest(http.MethodPost, "/api/v1/admin/auth/login", bytes.NewBufferString(`{"username":"admin","password":"secure-password-for-tests"}`)))
	if login.Code != http.StatusOK {
		t.Fatalf("login status: %d %s", login.Code, login.Body.String())
	}
	var session struct {
		CSRFToken string `json:"csrfToken"`
	}
	if err := json.Unmarshal(login.Body.Bytes(), &session); err != nil {
		t.Fatal(err)
	}
	cookies := login.Result().Cookies()
	var body bytes.Buffer
	form := multipart.NewWriter(&body)
	imageFile, err := form.CreateFormFile("file", "replacement.png")
	if err != nil {
		t.Fatal(err)
	}
	if err := png.Encode(imageFile, image.NewRGBA(image.Rect(0, 0, 2, 2))); err != nil {
		t.Fatal(err)
	}
	if err := form.Close(); err != nil {
		t.Fatal(err)
	}
	request := httptest.NewRequest(http.MethodPut, "/api/v1/admin/projects/"+strconv.FormatInt(project.ID, 10)+"/media/"+strconv.FormatInt(mediaID, 10), &body)
	request.Header.Set("Content-Type", form.FormDataContentType())
	request.Header.Set("X-CSRF-Token", session.CSRFToken)
	request.AddCookie(cookies[0])
	response := httptest.NewRecorder()
	server.Handler().ServeHTTP(response, request)
	if response.Code != http.StatusInternalServerError {
		t.Fatalf("replacement status = %d, want %d: %s", response.Code, http.StatusInternalServerError, response.Body.String())
	}
	var savedKey string
	if err := store.DB.QueryRowContext(t.Context(), `SELECT storage_key FROM project_media WHERE id=?`, mediaID).Scan(&savedKey); err != nil {
		t.Fatal(err)
	}
	savedProject, err := store.GetProject(t.Context(), project.ID, false, true)
	if err != nil {
		t.Fatal(err)
	}
	if savedKey != oldKey || savedProject.CoverImage != project.CoverImage || storage.count() != 0 {
		t.Fatalf("failed replacement left broken state: key=%q cover=%q stored objects=%d", savedKey, savedProject.CoverImage, storage.count())
	}
}

func TestPasswordAndTOTP(t *testing.T) {
	hash, err := hashPassword("correct-password")
	if err != nil || !verifyPassword(hash, "correct-password") || verifyPassword(hash, "incorrect-password") {
		t.Fatal("password verification failed")
	}
	if verifyTOTP("JBSWY3DPEHPK3PXP", "000000", time.Unix(1700000000, 0)) {
		t.Fatal("unexpected TOTP match")
	}
}

func TestLoginRateLimitUsesAddressNotPort(t *testing.T) {
	_, server := testServer(t)
	for attempt := 0; attempt < 8; attempt++ {
		request := httptest.NewRequest(http.MethodPost, "/api/v1/admin/auth/login", bytes.NewReader([]byte(`{"username":"admin","password":"wrong-password"}`)))
		request.RemoteAddr = "192.0.2.1:" + strconv.Itoa(5100+attempt)
		response := httptest.NewRecorder()
		server.Handler().ServeHTTP(response, request)
		if response.Code != http.StatusUnauthorized {
			t.Fatalf("attempt %d: %d", attempt, response.Code)
		}
	}
	request := httptest.NewRequest(http.MethodPost, "/api/v1/admin/auth/login", bytes.NewReader([]byte(`{"username":"admin","password":"wrong-password"}`)))
	request.RemoteAddr = "192.0.2.1:6000"
	response := httptest.NewRecorder()
	server.Handler().ServeHTTP(response, request)
	if response.Code != http.StatusTooManyRequests {
		t.Fatalf("rate limit bypassed: %d", response.Code)
	}
}

func TestAdminSessionAndPublication(t *testing.T) {
	store, server := testServer(t)
	handler := server.Handler()
	loginBody := []byte(`{"username":"admin","password":"secure-password-for-tests"}`)
	login := httptest.NewRecorder()
	handler.ServeHTTP(login, httptest.NewRequest(http.MethodPost, "/api/v1/admin/auth/login", bytes.NewReader(loginBody)))
	if login.Code != http.StatusOK {
		t.Fatalf("login status: %d %s", login.Code, login.Body.String())
	}
	var session struct {
		CSRFToken string `json:"csrfToken"`
	}
	if err := json.Unmarshal(login.Body.Bytes(), &session); err != nil {
		t.Fatal(err)
	}
	cookies := login.Result().Cookies()
	if len(cookies) != 1 || !cookies[0].HttpOnly {
		t.Fatal("missing secure session cookie")
	}
	project := Project{Slug: "sample", RouteSlug: "sample-project", Title: "Sample", Client: "Test client", Status: "draft", Industry: "services", Disciplines: []string{"identity"}, GridCoverPosition: "top", Priority: 999, Tags: []string{"identity", "print"}, Gallery: []string{"/legacy/gallery.png"}, Details: ProjectDetails{Challenge: "Before", Solution: "After"}, Video: &ProjectVideo{Type: "youtube", Src: "https://youtube.com/shorts/example", AspectRatio: "9 / 16"}}
	body, _ := json.Marshal(project)
	withoutCSRF := httptest.NewRequest(http.MethodPost, "/api/v1/admin/projects", bytes.NewReader(body))
	withoutCSRF.AddCookie(cookies[0])
	blocked := httptest.NewRecorder()
	handler.ServeHTTP(blocked, withoutCSRF)
	if blocked.Code != http.StatusForbidden {
		t.Fatalf("CSRF not enforced: %d", blocked.Code)
	}
	refresh := httptest.NewRequest(http.MethodGet, "/api/v1/admin/auth/session", nil)
	refresh.AddCookie(cookies[0])
	refreshed := httptest.NewRecorder()
	handler.ServeHTTP(refreshed, refresh)
	if refreshed.Code != http.StatusOK || !bytes.Contains(refreshed.Body.Bytes(), []byte(session.CSRFToken)) {
		t.Fatalf("session changed CSRF token: %d %s", refreshed.Code, refreshed.Body.String())
	}
	create := httptest.NewRequest(http.MethodPost, "/api/v1/admin/projects", bytes.NewReader(body))
	create.AddCookie(cookies[0])
	create.Header.Set("X-CSRF-Token", session.CSRFToken)
	created := httptest.NewRecorder()
	handler.ServeHTTP(created, create)
	if created.Code != http.StatusCreated {
		t.Fatalf("create failed: %d %s", created.Code, created.Body.String())
	}
	if !bytes.Contains(created.Body.Bytes(), []byte(`"gridCoverPosition":"top"`)) || !bytes.Contains(created.Body.Bytes(), []byte(`"priority":999`)) || !bytes.Contains(created.Body.Bytes(), []byte(`"homepageVisible":true`)) || !bytes.Contains(created.Body.Bytes(), []byte(`"aspectRatio":"9 / 16"`)) {
		t.Fatalf("submitted fields not preserved: %s", created.Body.String())
	}
	savedProject, err := store.GetProject(t.Context(), 1, false, true)
	if err != nil || len(savedProject.GalleryImages) != 1 || savedProject.GalleryImages[0] != "/legacy/gallery.png" {
		t.Fatalf("legacy gallery alias not saved: %#v, error: %v", savedProject.GalleryImages, err)
	}
	public := httptest.NewRecorder()
	handler.ServeHTTP(public, httptest.NewRequest(http.MethodGet, "/api/v1/projects", nil))
	if public.Code != http.StatusOK || public.Body.String() != "[]\n" {
		t.Fatalf("draft leaked: %s", public.Body.String())
	}
	project.Status = "published"
	project.ID = 1
	hidden := false
	project.HomepageVisible = &hidden
	body, _ = json.Marshal(project)
	update := httptest.NewRequest(http.MethodPut, "/api/v1/admin/projects/1", bytes.NewReader(body))
	update.AddCookie(cookies[0])
	update.Header.Set("X-CSRF-Token", session.CSRFToken)
	rejected := httptest.NewRecorder()
	handler.ServeHTTP(rejected, update)
	if rejected.Code != http.StatusBadRequest || !bytes.Contains(rejected.Body.Bytes(), []byte("cover image is required before publishing")) {
		t.Fatalf("publish without cover status = %d, want %d: %s", rejected.Code, http.StatusBadRequest, rejected.Body.String())
	}
	project.CoverImage = "/portfolio-api/media/projects/1/cover/cover.png"
	body, _ = json.Marshal(project)
	update = httptest.NewRequest(http.MethodPut, "/api/v1/admin/projects/1", bytes.NewReader(body))
	update.AddCookie(cookies[0])
	update.Header.Set("X-CSRF-Token", session.CSRFToken)
	updated := httptest.NewRecorder()
	handler.ServeHTTP(updated, update)
	if updated.Code != http.StatusOK {
		t.Fatalf("publish failed: %d %s", updated.Code, updated.Body.String())
	}
	if !bytes.Contains(updated.Body.Bytes(), []byte(`"priority":999`)) || !bytes.Contains(updated.Body.Bytes(), []byte(`"homepageVisible":false`)) {
		t.Fatalf("priority or homepage flag not preserved on update: %s", updated.Body.String())
	}
	public = httptest.NewRecorder()
	handler.ServeHTTP(public, httptest.NewRequest(http.MethodGet, "/api/v1/projects", nil))
	if !bytes.Contains(public.Body.Bytes(), []byte(`"routeSlug":"sample-project"`)) {
		t.Fatalf("published project missing: %s", public.Body.String())
	}
	result, err := store.DB.ExecContext(t.Context(), `INSERT INTO project_media(project_id,media_type,storage_key,original_filename,mime_type,file_size) VALUES(?,?,?,?,?,?)`, 1, "cover", "projects/1/cover/cover.png", "cover.png", "image/png", 10)
	if err != nil {
		t.Fatal(err)
	}
	mediaID, err := result.LastInsertId()
	if err != nil {
		t.Fatal(err)
	}
	removeCover := httptest.NewRequest(http.MethodDelete, "/api/v1/admin/projects/1/media/"+strconv.FormatInt(mediaID, 10), nil)
	removeCover.AddCookie(cookies[0])
	removeCover.Header.Set("X-CSRF-Token", session.CSRFToken)
	removeCoverResponse := httptest.NewRecorder()
	handler.ServeHTTP(removeCoverResponse, removeCover)
	if removeCoverResponse.Code != http.StatusBadRequest || !bytes.Contains(removeCoverResponse.Body.Bytes(), []byte("published project requires a cover")) {
		t.Fatalf("published cover deletion status = %d, want %d: %s", removeCoverResponse.Code, http.StatusBadRequest, removeCoverResponse.Body.String())
	}
	var remainingMedia int
	if err := store.DB.QueryRowContext(t.Context(), `SELECT COUNT(*) FROM project_media WHERE id=?`, mediaID).Scan(&remainingMedia); err != nil {
		t.Fatal(err)
	}
	if remainingMedia != 1 {
		t.Fatalf("published cover metadata removed: count=%d", remainingMedia)
	}
}
