import { Service } from '@angular/core';

/** Twice the largest size on screen, so it stays sharp on dense displays. */
const SIZE = 256;

@Service()
export class PhotoResizer {
  /**
   * Crops a picture to a centred square and makes it small enough to store with the account.
   * Drawing it again also drops hidden details, such as where it was taken. Fails if the file is not
   * a picture the browser can read.
   */
  async resize(file: Blob): Promise<string> {
    const picture = await createImageBitmap(file);
    const side = Math.min(picture.width, picture.height);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SIZE;
    const context = canvas.getContext('2d')!;
    // JPEG has no transparency, which would turn black.
    context.fillStyle = 'white';
    context.fillRect(0, 0, SIZE, SIZE);
    context.drawImage(
      picture,
      (picture.width - side) / 2,
      (picture.height - side) / 2,
      side,
      side,
      0,
      0,
      SIZE,
      SIZE,
    );
    picture.close();
    return canvas.toDataURL('image/jpeg', 0.85);
  }
}
