import test from "node:test";
import assert from "node:assert/strict";
import { getVideoThumbnailUrl } from "../src/utils/videoThumbnail.js";

test("video thumbnail prefers the supplied thumbnail URL", () => {
  assert.equal(
    getVideoThumbnailUrl("https://res.cloudinary.com/demo/video/upload/clip.mp4", "https://example.com/thumb.jpg"),
    "https://example.com/thumb.jpg",
  );
});

test("video thumbnail creates the same Cloudinary poster for gallery and card previews", () => {
  assert.equal(
    getVideoThumbnailUrl("https://res.cloudinary.com/demo/video/upload/v123/clip.mp4"),
    "https://res.cloudinary.com/demo/video/upload/so_1,f_jpg/v123/clip.jpg",
  );
});

test("non-Cloudinary video URLs without a thumbnail have no generated poster", () => {
  assert.equal(getVideoThumbnailUrl("https://cdn.example.com/video.mp4"), "");
});
