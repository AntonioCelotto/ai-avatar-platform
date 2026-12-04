export const menuPhotoMaxBytes = 3 * 1024 * 1024;
export const menuPhotoExtensions = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp"
};
export const menuPhotoTypes = Object.keys(menuPhotoExtensions).join(",");

export function menuPhotoType(bytes) {
  if (bytes.length < 16) return "";
  const startsWith = (signature, offset = 0) => signature.every((byte, index) => bytes[offset + index] === byte);
  if (startsWith([137, 80, 78, 71, 13, 10, 26, 10])) return "image/png";
  if (startsWith([255, 216, 255])) return "image/jpeg";
  if (startsWith([82, 73, 70, 70]) && startsWith([87, 69, 66, 80], 8)) return "image/webp";
  return "";
}
