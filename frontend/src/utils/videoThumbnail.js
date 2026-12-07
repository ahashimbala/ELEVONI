/** Return the stable preview image used for a video in galleries and product cards. */
export const getVideoThumbnailUrl = (src = "", explicitThumbnail = "") => {
  if (explicitThumbnail) return explicitThumbnail;
  if (!/res\.cloudinary\.com/i.test(src) || !/\/video\/upload\//i.test(src)) return "";

  const [path, query = ""] = String(src).split(/\?(.*)/s);
  const imagePath = path
    .replace("/video/upload/", "/video/upload/so_1,f_jpg/")
    .replace(/\.(mp4|webm|mov|ogg)$/i, ".jpg");
  return `${imagePath}${query ? `?${query}` : ""}`;
};
