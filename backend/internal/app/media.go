package app

import (
	"bytes"
	"context"
	"fmt"
	"image"
	"image/jpeg"
	"image/png"
	"io"
	"log/slog"
	"mime/multipart"
	"net/http"
	"path/filepath"
	"strconv"
	"strings"

	"golang.org/x/image/webp"
)

const maxMediaBytes = 20 << 20

var allowedImageTypes = map[string]bool{
	"image/jpeg": true,
	"image/png":  true,
	"image/webp": true,
}

type decodedMedia struct {
	data        []byte
	contentType string
	width       int
	height      int
	ext         string
}

// readAndValidateImage reads an uploaded image part, enforces size/type/dimension
// limits and returns the raw bytes plus detected metadata.
func readAndValidateImage(reader io.Reader, maxBytes int64) (*decodedMedia, error) {
	data, err := io.ReadAll(io.LimitReader(reader, maxBytes+1))
	if err != nil || len(data) == 0 || int64(len(data)) > maxBytes {
		return nil, fmt.Errorf("invalid file")
	}
	contentType := http.DetectContentType(data)
	if !allowedImageTypes[contentType] {
		return nil, fmt.Errorf("only JPEG, PNG, and WebP are allowed")
	}
	config, format, err := image.DecodeConfig(bytes.NewReader(data))
	if err != nil || config.Width < 1 || config.Height < 1 || config.Width > 12000 || config.Height > 12000 {
		return nil, fmt.Errorf("invalid image dimensions")
	}
	ext := map[string]string{"jpeg": ".jpg", "png": ".png", "webp": ".webp"}[format]
	if ext == "" {
		ext = ".bin"
	}
	return &decodedMedia{data: data, contentType: contentType, width: config.Width, height: config.Height, ext: ext}, nil
}

func decodeDeckImage(media *decodedMedia) (image.Image, error) {
	if media.contentType == "image/webp" {
		return webp.Decode(bytes.NewReader(media.data))
	}
	img, _, err := image.Decode(bytes.NewReader(media.data))
	return img, err
}

// encodeDeckImage re-encodes a decoded page. WebP input is re-encoded as PNG
// because there is no WebP encoder; JPEG stays JPEG at quality 90.
func encodeDeckImage(img image.Image, sourceContentType string) (*decodedMedia, error) {
	out := img
	var buf bytes.Buffer
	contentType := sourceContentType
	ext := ".bin"
	var err error
	if sourceContentType == "image/png" || sourceContentType == "image/webp" {
		contentType = "image/png"
		ext = ".png"
		err = png.Encode(&buf, out)
	} else {
		contentType = "image/jpeg"
		ext = ".jpg"
		err = jpeg.Encode(&buf, out, &jpeg.Options{Quality: 90})
	}
	if err != nil {
		return nil, fmt.Errorf("unable to encode image")
	}
	bounds := out.Bounds()
	return &decodedMedia{data: buf.Bytes(), contentType: contentType, width: bounds.Dx(), height: bounds.Dy(), ext: ext}, nil
}

// processDeckPage decodes an uploaded deck page and re-encodes it. When stamp
// is true it also returns the watermarked variant plus the pristine encoded
// bytes so callers can keep an unstamped backup.
func processDeckPage(media *decodedMedia, stamp bool) (*decodedMedia, *decodedMedia, error) {
	src, err := decodeDeckImage(media)
	if err != nil {
		return nil, nil, fmt.Errorf("invalid image")
	}
	pristine, err := encodeDeckImage(src, media.contentType)
	if err != nil {
		return nil, nil, err
	}
	if !stamp {
		return pristine, nil, nil
	}
	stampedImg, err := applyDeckWatermark(src)
	if err != nil {
		return nil, nil, err
	}
	stamped, err := encodeDeckImage(stampedImg, media.contentType)
	if err != nil {
		return nil, nil, err
	}
	return stamped, pristine, nil
}

func (s *Server) countDeckMedia(ctx context.Context, projectID int64) int {
	var count int
	_ = s.store.DB.QueryRowContext(ctx, `SELECT COUNT(*) FROM project_media WHERE project_id=? AND media_type='deck'`, projectID).Scan(&count)
	return count
}

// ─────────────────────────── Site media ───────────────────────────

// POST /api/v1/admin/site-media — authenticated upload for site imagery
// (banners, studio photos, service images) and campaign assets. Objects land
// under site/, banners/ or campaign/ keys in SeaweedFS and are served via
// /portfolio-api/media/...
func (s *Server) uploadSiteMedia(w http.ResponseWriter, r *http.Request) {
	folder := r.FormValue("folder")
	if folder != "banners" && folder != "campaign" && folder != "documents" && folder != "videos" {
		folder = "site"
	}
	// Campaign/videos may carry MP4 videos (up to 100 MB); documents may carry PDFs (up to 32 MB).
	limit := int64(maxMediaBytes)
	if folder == "campaign" || folder == "videos" {
		limit = 100 << 20
	} else if folder == "documents" {
		limit = 32 << 20
	}
	r.Body = http.MaxBytesReader(w, r.Body, limit+(4<<20))
	if err := r.ParseMultipartForm(32 << 20); err != nil {
		apiError(w, 400, "file exceeds size limit")
		return
	}
	file, header, err := r.FormFile("file")
	if err != nil {
		apiError(w, 400, "file is required")
		return
	}
	defer file.Close()
	data, err := io.ReadAll(io.LimitReader(file, limit+1))
	if err != nil || len(data) == 0 || int64(len(data)) > limit {
		apiError(w, 400, "invalid file")
		return
	}
	contentType := http.DetectContentType(data)
	var width, height int
	ext := ""
	if contentType == "video/mp4" && (folder == "campaign" || folder == "videos") {
		ext = ".mp4"
	} else if contentType == "application/pdf" || (strings.HasSuffix(strings.ToLower(header.Filename), ".pdf") && bytes.HasPrefix(data, []byte("%PDF-"))) {
		contentType = "application/pdf"
		ext = ".pdf"
		if folder == "site" {
			folder = "documents"
		}
	} else {
		media, mediaErr := readAndValidateImage(bytes.NewReader(data), maxMediaBytes)
		if mediaErr != nil {
			apiError(w, 400, mediaErr.Error())
			return
		}
		data = media.data
		contentType = media.contentType
		width, height = media.width, media.height
		ext = media.ext
	}
	token, _ := randomToken(18)
	if ext == "" {
		ext = ".jpg"
	}
	key := fmt.Sprintf("%s/%s%s", folder, token, strings.ToLower(ext))
	if err = s.storage.Put(r.Context(), key, contentType, bytes.NewReader(data), int64(len(data))); err != nil {
		slog.Error("site media upload failed", "error", err)
		apiError(w, 502, "storage unavailable")
		return
	}
	session := currentSession(r)
	s.store.Audit(r.Context(), session.AdminID, "site-media.upload", "site-media", key, clientIP(r))
	writeJSON(w, 201, map[string]any{
		"key":         key,
		"url":         "/portfolio-api/media/" + key,
		"filename":    filepath.Base(header.Filename),
		"contentType": contentType,
		"size":        len(data),
		"folder":      folder,
		"width":       width,
		"height":      height,
	})
}

func (s *Server) findMediaUsages(ctx context.Context, key string) []string {
	mediaURL := "/portfolio-api/media/" + key
	var usedIn []string
	rows, err := s.store.DB.QueryContext(ctx, `
		SELECT p.title FROM project_media pm
		JOIN projects p ON p.id = pm.project_id
		WHERE (pm.storage_key = ? OR pm.source_key = ?) AND p.deleted_at IS NULL
	`, key, key)
	if err == nil {
		defer rows.Close()
		for rows.Next() {
			var title string
			if rows.Scan(&title) == nil && title != "" {
				usedIn = append(usedIn, "Project: "+title)
			}
		}
	}
	sRows, err := s.store.DB.QueryContext(ctx, `SELECT key, value_json FROM site_settings`)
	if err == nil {
		defer sRows.Close()
		for sRows.Next() {
			var sKey, val string
			if sRows.Scan(&sKey, &val) == nil && (strings.Contains(val, mediaURL) || strings.Contains(val, key)) {
				usedIn = append(usedIn, "Settings: "+sKey)
			}
		}
	}
	return usedIn
}

func (s *Server) listAllMedia(w http.ResponseWriter, r *http.Request) {
	prefixes := []string{"site/", "banners/", "campaign/", "documents/", "videos/", "projects/"}
	type mediaItem struct {
		Key          string   `json:"key"`
		URL          string   `json:"url"`
		Folder       string   `json:"folder"`
		Filename     string   `json:"filename"`
		ContentType  string   `json:"contentType"`
		Size         int64    `json:"size"`
		LastModified string   `json:"lastModified"`
		UsedIn       []string `json:"usedIn"`
	}

	// Preload project_media and site_settings once for fast usage lookup
	projUsage := map[string][]string{}
	if rows, err := s.store.DB.QueryContext(r.Context(), `
		SELECT pm.storage_key, p.title FROM project_media pm
		JOIN projects p ON p.id = pm.project_id
		WHERE p.deleted_at IS NULL
	`); err == nil {
		defer rows.Close()
		for rows.Next() {
			var sk, title string
			if rows.Scan(&sk, &title) == nil {
				projUsage[sk] = append(projUsage[sk], "Project: "+title)
			}
		}
	}
	settingsText := map[string]string{}
	if sRows, err := s.store.DB.QueryContext(r.Context(), `SELECT key, value_json FROM site_settings`); err == nil {
		defer sRows.Close()
		for sRows.Next() {
			var k, v string
			if sRows.Scan(&k, &v) == nil {
				settingsText[k] = v
			}
		}
	}

	var items []mediaItem
	for _, prefix := range prefixes {
		objs, err := s.storage.List(r.Context(), prefix)
		if err != nil {
			continue
		}
		for _, obj := range objs {
			if strings.HasPrefix(obj.Key, "orig/") {
				continue
			}
			parts := strings.Split(obj.Key, "/")
			folder := parts[0]
			filename := parts[len(parts)-1]
			ct := obj.ContentType
			if ct == "" {
				lower := strings.ToLower(filename)
				switch {
				case strings.HasSuffix(lower, ".png"):
					ct = "image/png"
				case strings.HasSuffix(lower, ".webp"):
					ct = "image/webp"
				case strings.HasSuffix(lower, ".jpg"), strings.HasSuffix(lower, ".jpeg"):
					ct = "image/jpeg"
				case strings.HasSuffix(lower, ".mp4"):
					ct = "video/mp4"
				case strings.HasSuffix(lower, ".pdf"):
					ct = "application/pdf"
				default:
					ct = "application/octet-stream"
				}
			}
			used := append([]string{}, projUsage[obj.Key]...)
			mediaURL := "/portfolio-api/media/" + obj.Key
			for sKey, sVal := range settingsText {
				if strings.Contains(sVal, mediaURL) || strings.Contains(sVal, obj.Key) {
					used = append(used, "Settings: "+sKey)
				}
			}
			lm := ""
			if !obj.LastModified.IsZero() {
				lm = obj.LastModified.UTC().Format("2006-01-02T15:04:05Z")
			}
			items = append(items, mediaItem{
				Key:          obj.Key,
				URL:          mediaURL,
				Folder:       folder,
				Filename:     filename,
				ContentType:  ct,
				Size:         obj.Size,
				LastModified: lm,
				UsedIn:       used,
			})
		}
	}
	if items == nil {
		items = []mediaItem{}
	}
	writeJSON(w, 200, map[string]any{"items": items})
}

func (s *Server) deleteGlobalMedia(w http.ResponseWriter, r *http.Request) {
	key, err := safeObjectKey(r.URL.Query().Get("key"))
	if err != nil || strings.HasPrefix(key, "orig/") {
		apiError(w, 400, "invalid media key")
		return
	}
	usedIn := s.findMediaUsages(r.Context(), key)
	force := r.URL.Query().Get("force") == "true"
	if len(usedIn) > 0 && !force {
		writeJSON(w, 409, map[string]any{
			"error":  "Media sedang digunakan. Konfirmasi penghapusan paksa jika yakin.",
			"usedIn": usedIn,
		})
		return
	}
	if err := s.storage.Delete(r.Context(), key); err != nil {
		apiError(w, 502, "storage unavailable")
		return
	}
	session := currentSession(r)
	s.store.Audit(r.Context(), session.AdminID, "media.delete", "site-media", key, clientIP(r))
	writeJSON(w, 200, map[string]any{"deleted": true, "key": key})
}

// ─────────────────────────── Work media replace / alt ───────────────────────────

// PUT /api/v1/admin/projects/{id}/media/{mediaId} — replace the file behind an
// existing media item. The old object is deleted only after the DB row and the
// project's media references have been updated.
func (s *Server) replaceMedia(w http.ResponseWriter, r *http.Request) {
	id, err := parseID(r.PathValue("id"))
	if err != nil {
		apiError(w, 400, err.Error())
		return
	}
	mediaID, err := parseID(r.PathValue("mediaId"))
	if err != nil {
		apiError(w, 400, err.Error())
		return
	}
	var oldKey, mediaType, oldAlt, oldSourceKey string
	var oldWatermarkState int
	if err = s.store.DB.QueryRowContext(r.Context(), `SELECT storage_key,media_type,alt_text,source_key,watermark_state FROM project_media WHERE id=? AND project_id=?`, mediaID, id).Scan(&oldKey, &mediaType, &oldAlt, &oldSourceKey, &oldWatermarkState); err != nil {
		apiError(w, 404, "media not found")
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, maxMediaBytes+1<<20)
	if err = r.ParseMultipartForm(32 << 20); err != nil {
		apiError(w, 400, "file exceeds 20 MB")
		return
	}
	file, header, err := r.FormFile("file")
	if err != nil {
		apiError(w, 400, "file is required")
		return
	}
	defer file.Close()
	media, err := readAndValidateImage(file, maxMediaBytes)
	if err != nil {
		apiError(w, 400, err.Error())
		return
	}
	altText := r.FormValue("altText")
	if altText == "" {
		altText = oldAlt
	}
	token, _ := randomToken(18)
	newKey := fmt.Sprintf("projects/%d/%s/%s%s", id, mediaType, token, strings.ToLower(media.ext))
	if err = s.storage.Put(r.Context(), newKey, media.contentType, bytes.NewReader(media.data), int64(len(media.data))); err != nil {
		slog.Error("media replace upload failed", "error", err)
		apiError(w, 502, "storage unavailable")
		return
	}
	oldURL := "/portfolio-api/media/" + oldKey
	newURL := "/portfolio-api/media/" + newKey
	tx, err := s.store.DB.BeginTx(r.Context(), nil)
	if err != nil {
		_ = s.storage.Delete(r.Context(), newKey)
		apiError(w, 500, "unable to update media")
		return
	}
	defer tx.Rollback()
	rollbackReplacement := func(message string) {
		_ = tx.Rollback()
		s.cleanupUploadedMedia(r.Context(), id, newKey)
		apiError(w, 500, message)
	}
	project, err := scanProject(tx.QueryRowContext(r.Context(), `SELECT `+projectColumns+` FROM projects WHERE id=? AND deleted_at IS NULL`, id))
	if err != nil {
		rollbackReplacement("unable to load project for media replacement")
		return
	}
	result, err := tx.ExecContext(r.Context(), `UPDATE project_media SET storage_key=?,original_filename=?,mime_type=?,file_size=?,width=?,height=?,alt_text=? WHERE id=? AND project_id=?`, newKey, filepath.Base(header.Filename), media.contentType, len(media.data), media.width, media.height, altText, mediaID, id)
	if err != nil {
		rollbackReplacement("unable to update media")
		return
	}
	if affected, rowsErr := result.RowsAffected(); rowsErr != nil || affected == 0 {
		rollbackReplacement("unable to update media")
		return
	}
	referencesChanged := false
	switch mediaType {
	case "cover":
		if project.CoverImage == oldURL || project.CoverImage == "" {
			project.CoverImage = newURL
			referencesChanged = true
		}
		if project.HeroImage == oldURL || project.HeroImage == "" {
			project.HeroImage = newURL
			referencesChanged = true
		}
	case "hover":
		if project.HoverImage == oldURL {
			project.HoverImage = newURL
			referencesChanged = true
		}
	case "gallery":
		for index, image := range project.GalleryImages {
			if image == oldURL {
				project.GalleryImages[index] = newURL
				referencesChanged = true
			}
		}
	}
	if referencesChanged {
		if _, err = tx.ExecContext(r.Context(), `UPDATE projects SET cover_image=?,hero_image=?,hover_image=?,gallery_images_json=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND deleted_at IS NULL`, project.CoverImage, project.HeroImage, project.HoverImage, encode(project.GalleryImages), id); err != nil {
			rollbackReplacement("unable to link media to project")
			return
		}
	}
	if mediaType == "deck" {
		if _, err = tx.ExecContext(r.Context(), `UPDATE project_media SET watermark_state=0,source_key='' WHERE id=? AND project_id=?`, mediaID, id); err != nil {
			rollbackReplacement("unable to update media")
			return
		}
	}
	if err = tx.Commit(); err != nil {
		apiError(w, 500, "unable to commit media replacement")
		return
	}
	if mediaType == "deck" && oldSourceKey != "" {
		if err = s.storage.Delete(r.Context(), oldSourceKey); err != nil {
			slog.Warn("old deck backup cleanup failed", "key", oldSourceKey, "error", err)
		}
	}
	if err = s.storage.Delete(r.Context(), oldKey); err != nil {
		slog.Warn("old media object cleanup failed", "key", oldKey, "error", err)
	}
	if mediaType == "deck" {
		s.reconcileDeckWatermarks(r.Context(), id)
	}
	session := currentSession(r)
	s.store.Audit(r.Context(), session.AdminID, "media.replace", "project", strconv.FormatInt(id, 10), clientIP(r))
	writeJSON(w, 200, map[string]any{"id": mediaID, "url": newURL, "width": media.width, "height": media.height})
}

// PATCH /api/v1/admin/projects/{id}/media/{mediaId} — update alt text only.
func (s *Server) updateMediaAlt(w http.ResponseWriter, r *http.Request) {
	id, err := parseID(r.PathValue("id"))
	if err != nil {
		apiError(w, 400, err.Error())
		return
	}
	mediaID, err := parseID(r.PathValue("mediaId"))
	if err != nil {
		apiError(w, 400, err.Error())
		return
	}
	var input struct {
		AltText string `json:"altText"`
	}
	if !decodeJSON(w, r, &input) {
		return
	}
	if len(input.AltText) > 500 {
		apiError(w, 400, "alt text too long")
		return
	}
	result, err := s.store.DB.ExecContext(r.Context(), `UPDATE project_media SET alt_text=? WHERE id=? AND project_id=?`, input.AltText, mediaID, id)
	if err != nil {
		apiError(w, 500, "unable to update media")
		return
	}
	affected, _ := result.RowsAffected()
	if affected == 0 {
		apiError(w, 404, "media not found")
		return
	}
	session := currentSession(r)
	s.store.Audit(r.Context(), session.AdminID, "media.alt", "project", strconv.FormatInt(id, 10), clientIP(r))
	writeJSON(w, 200, map[string]bool{"ok": true})
}

// ─────────────────────────── Whole-deck replace ───────────────────────────

// POST /api/v1/admin/projects/{id}/deck — replace the entire deck in one call.
// Accepts multipart field "files" (ordered) or repeated "file" parts. Each page
// is validated, re-encoded and stored; old deck objects are removed only
// after the DB swap commits.
func (s *Server) replaceDeck(w http.ResponseWriter, r *http.Request) {
	id, err := parseID(r.PathValue("id"))
	if err != nil {
		apiError(w, 400, err.Error())
		return
	}
	_, err = s.store.GetProject(r.Context(), id, false, true)
	if err != nil {
		apiError(w, 404, "project not found")
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, 160<<20)
	if err = r.ParseMultipartForm(32 << 20); err != nil {
		apiError(w, 400, "upload too large")
		return
	}
	var headers []*multipart.FileHeader
	if files := r.MultipartForm.File["files"]; len(files) > 0 {
		headers = files
	} else {
		headers = r.MultipartForm.File["file"]
	}
	if len(headers) == 0 {
		apiError(w, 400, "no files provided")
		return
	}
	if len(headers) > 100 {
		apiError(w, 400, "too many pages (max 100)")
		return
	}
	type staged struct {
		key         string
		sourceKey   string
		state       int
		filename    string
		contentType string
		size        int
		width       int
		height      int
	}
	totalPages := len(headers)
	stagedPages := make([]staged, 0, totalPages)
	for i, header := range headers {
		file, openErr := header.Open()
		if openErr != nil {
			apiError(w, 400, "unable to read file")
			return
		}
		media, readErr := readAndValidateImage(file, maxMediaBytes)
		file.Close()
		if readErr != nil {
			apiError(w, 400, fmt.Sprintf("page %d: %s", i+1, readErr.Error()))
			return
		}
		// Only interior slides carry the watermark; the first and last slide of
		// the complete deck always stay pristine.
		stamp := isDeckInterior(i, totalPages)
		processed, pristine, procErr := processDeckPage(media, stamp)
		if procErr != nil {
			apiError(w, 400, fmt.Sprintf("page %d: %s", i+1, procErr.Error()))
			return
		}
		token, _ := randomToken(18)
		key := fmt.Sprintf("projects/%d/deck/%s-%03d%s", id, token, i+1, strings.ToLower(processed.ext))
		if err = s.storage.Put(r.Context(), key, processed.contentType, bytes.NewReader(processed.data), int64(len(processed.data))); err != nil {
			slog.Error("deck page upload failed", "error", err)
			apiError(w, 502, "storage unavailable")
			return
		}
		page := staged{
			key: key, filename: filepath.Base(header.Filename), contentType: processed.contentType,
			size: len(processed.data), width: processed.width, height: processed.height,
		}
		if stamp {
			sourceKey := fmt.Sprintf("orig/deck/%d/%s-%03d-src%s", id, token, i+1, strings.ToLower(pristine.ext))
			if err = s.storage.Put(r.Context(), sourceKey, pristine.contentType, bytes.NewReader(pristine.data), int64(len(pristine.data))); err != nil {
				slog.Error("deck page backup upload failed", "error", err)
				apiError(w, 502, "storage unavailable")
				return
			}
			page.sourceKey = sourceKey
			page.state = deckWatermarkStamped
		}
		stagedPages = append(stagedPages, page)
	}
	// Swap deck rows atomically, then remove the old objects.
	oldKeys := []string{}
	rows, qerr := s.store.DB.QueryContext(r.Context(), `SELECT storage_key,source_key FROM project_media WHERE project_id=? AND media_type='deck'`, id)
	if qerr == nil {
		for rows.Next() {
			var key, sourceKey string
			if rows.Scan(&key, &sourceKey) == nil {
				oldKeys = append(oldKeys, key)
				if sourceKey != "" {
					oldKeys = append(oldKeys, sourceKey)
				}
			}
		}
		rows.Close()
	}
	tx, err := s.store.DB.BeginTx(r.Context(), nil)
	if err != nil {
		apiError(w, 500, "unable to replace deck")
		return
	}
	defer tx.Rollback()
	if _, err = tx.ExecContext(r.Context(), `DELETE FROM project_media WHERE project_id=? AND media_type='deck'`, id); err != nil {
		apiError(w, 500, "unable to replace deck")
		return
	}
	for i, page := range stagedPages {
		if _, err = tx.ExecContext(r.Context(), `INSERT INTO project_media(project_id,media_type,storage_key,original_filename,mime_type,file_size,width,height,sort_order,watermark_state,source_key) VALUES(?,?,?,?,?,?,?,?,?,?,?)`, id, "deck", page.key, page.filename, page.contentType, page.size, page.width, page.height, i, page.state, page.sourceKey); err != nil {
			apiError(w, 500, "unable to replace deck")
			return
		}
	}
	if err = tx.Commit(); err != nil {
		apiError(w, 500, "unable to replace deck")
		return
	}
	for _, key := range oldKeys {
		if err = s.storage.Delete(r.Context(), key); err != nil {
			slog.Warn("old deck object cleanup failed", "key", key, "error", err)
		}
	}
	session := currentSession(r)
	s.store.Audit(r.Context(), session.AdminID, "deck.replace", "project", strconv.FormatInt(id, 10), clientIP(r))
	urls := make([]string, 0, len(stagedPages))
	for _, page := range stagedPages {
		urls = append(urls, "/portfolio-api/media/"+page.key)
	}
	writeJSON(w, 200, map[string]any{"count": len(stagedPages), "urls": urls})
}
