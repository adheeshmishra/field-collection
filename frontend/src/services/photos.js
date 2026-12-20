export async function compressPhoto(file) {
  const image = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  try {
    for (let size = 1200; size >= 200; size = Math.floor(size * 0.8)) {
      const ratio = Math.min(1, size / Math.max(image.width, image.height));
      canvas.width = Math.max(1, Math.round(image.width * ratio));
      canvas.height = Math.max(1, Math.round(image.height * ratio));
      canvas
        .getContext("2d")
        .drawImage(image, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL("image/jpeg", 0.76);
      if (data.length <= 88000) return data;
    }
    throw Error("Image too large");
  } finally {
    image.close();
  }
}

export function keepPhotos(row, indices) {
  return {
    photos: indices.map((i) => row.photos[i]),
    photoDates: indices.map((i) => row.photoDates?.[i] ?? null),
    photoSources: indices.map((i) => row.photoSources?.[i] || "upload"),
  };
}
