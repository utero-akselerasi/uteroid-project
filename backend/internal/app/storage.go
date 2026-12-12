package app

import (
	"context"
	"fmt"
	"io"
	"path"
	"strings"
	"time"

	"github.com/minio/minio-go/v7"
	"github.com/minio/minio-go/v7/pkg/credentials"
)

type ObjectStorage struct {
	client *minio.Client
	bucket string
}

func OpenObjectStorage(ctx context.Context, cfg Config) (*ObjectStorage, error) {
	client, err := minio.New(cfg.S3Endpoint, &minio.Options{Creds: credentials.NewStaticV4(cfg.S3AccessKey, cfg.S3SecretKey, ""), Secure: cfg.S3UseSSL})
	if err != nil {
		return nil, err
	}
	storage := &ObjectStorage{client: client, bucket: cfg.S3Bucket}
	exists, err := client.BucketExists(ctx, cfg.S3Bucket)
	if err != nil {
		return nil, err
	}
	if !exists {
		if err = client.MakeBucket(ctx, cfg.S3Bucket, minio.MakeBucketOptions{}); err != nil {
			return nil, err
		}
	}
	return storage, nil
}
func (s *ObjectStorage) Put(ctx context.Context, key, contentType string, reader io.Reader, size int64) error {
	_, err := s.client.PutObject(ctx, s.bucket, key, reader, size, minio.PutObjectOptions{ContentType: contentType})
	return err
}
func (s *ObjectStorage) Get(ctx context.Context, key string) (*minio.Object, error) {
	return s.client.GetObject(ctx, s.bucket, key, minio.GetObjectOptions{})
}
func (s *ObjectStorage) Delete(ctx context.Context, key string) error {
	return s.client.RemoveObject(ctx, s.bucket, key, minio.RemoveObjectOptions{})
}

// ObjectInfo describes a stored object's metadata.
type ObjectInfo struct {
	ContentType string
	Size        int64
}

// ListedObject describes an object returned by List.
type ListedObject struct {
	Key          string    `json:"key"`
	Size         int64     `json:"size"`
	ContentType  string    `json:"contentType"`
	LastModified time.Time `json:"lastModified"`
}

func (s *ObjectStorage) List(ctx context.Context, prefix string) ([]ListedObject, error) {
	var out []ListedObject
	for obj := range s.client.ListObjects(ctx, s.bucket, minio.ListObjectsOptions{Prefix: prefix, Recursive: true}) {
		if obj.Err != nil {
			return nil, obj.Err
		}
		if obj.Key == "" || strings.HasSuffix(obj.Key, "/") {
			continue
		}
		out = append(out, ListedObject{
			Key:          obj.Key,
			Size:         obj.Size,
			ContentType:  obj.ContentType,
			LastModified: obj.LastModified,
		})
	}
	return out, nil
}

// GetBytes reads a whole object into memory. Callers must bound the size via
// readAndValidateImage afterwards; the read itself is capped at 64 MiB.
func (s *ObjectStorage) GetBytes(ctx context.Context, key string) ([]byte, ObjectInfo, error) {
	object, err := s.Get(ctx, key)
	if err != nil {
		return nil, ObjectInfo{}, err
	}
	defer object.Close()
	stat, err := object.Stat()
	if err != nil {
		return nil, ObjectInfo{}, err
	}
	data, err := io.ReadAll(io.LimitReader(object, 64<<20))
	if err != nil {
		return nil, ObjectInfo{}, err
	}
	return data, ObjectInfo{ContentType: stat.ContentType, Size: stat.Size}, nil
}

// objectStore is the subset of ObjectStorage used by the server, extracted so
// tests can substitute an in-memory implementation.
type objectStore interface {
	Put(ctx context.Context, key, contentType string, reader io.Reader, size int64) error
	Get(ctx context.Context, key string) (*minio.Object, error)
	GetBytes(ctx context.Context, key string) ([]byte, ObjectInfo, error)
	Delete(ctx context.Context, key string) error
	List(ctx context.Context, prefix string) ([]ListedObject, error)
}

func safeObjectKey(key string) (string, error) {
	clean := path.Clean("/" + key)
	if strings.Contains(clean, "..") || clean == "/" {
		return "", fmt.Errorf("invalid object key")
	}
	return strings.TrimPrefix(clean, "/"), nil
}
