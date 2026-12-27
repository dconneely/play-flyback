/** A 5 x 7 pixel font drawn for this game. Each character is seven rows, one base-32 digit each. */

const GLYPHS: Record<string, string> = {
  A: "EHHVHHH",
  B: "UHHUHHU",
  C: "EHGGGHE",
  D: "UHHHHHU",
  E: "VGGUGGV",
  F: "VGGUGGG",
  G: "EHGNHHE",
  H: "HHHVHHH",
  I: "E44444E",
  J: "72222IC",
  K: "HIKOKIH",
  L: "GGGGGGV",
  M: "HRLLHHH",
  N: "HHPLJHH",
  O: "EHHHHHE",
  P: "UHHUGGG",
  Q: "EHHHLID",
  R: "UHHUKIH",
  S: "FGGE11U",
  T: "V444444",
  U: "HHHHHHE",
  V: "HHHHHA4",
  W: "HHHLLLA",
  X: "HHA4AHH",
  Y: "HHA4444",
  Z: "V1248GV",
  "0": "EHJLPHE",
  "1": "4C4444E",
  "2": "EH1248V",
  "3": "V2421HE",
  "4": "26AIV22",
  "5": "VGU11HE",
  "6": "68GUHHE",
  "7": "V124888",
  "8": "EHHEHHE",
  "9": "EHHF12C",
  ".": "00000CC",
  ",": "0000C48",
  ":": "0CC0CC0",
  ";": "0CC0C48",
  "!": "4444404",
  "?": "EH12404",
  '"': "AA00000",
  "'": "4480000",
  "-": "000V000",
  "+": "044V440",
  "*": "04LEL40",
  "/": "01248G0",
  "=": "00V0V00",
  "(": "2488842",
  ")": "8422248",
  ">": "8421248",
  "<": "248G842",
  "%": "OP248J3",
  "#": "AAVAVAA",
  _: "000000V",
  "[": "E88888E",
  "]": "E22222E",
};

export const ADVANCE = 6;
export const LINE = 10;

/** Whether the pixel at a column and row of a character is lit. */
export function pixel(char: string, column: number, row: number): boolean {
  const rows = GLYPHS[char];
  return rows !== undefined && ((parseInt(rows[row], 32) >> (4 - column)) & 1) === 1;
}

export function textWidth(text: string, scale = 1): number {
  return Math.max(0, text.length * ADVANCE - 1) * scale;
}

export function drawText(
  context: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  scale: number,
  color: string,
): void {
  context.fillStyle = color;
  let left = Math.round(x);
  for (const char of text.toUpperCase()) {
    for (let row = 0; row < 7; row++) {
      for (let column = 0; column < 5; column++) {
        if (!pixel(char, column, row)) continue;
        context.fillRect(left + column * scale, Math.round(y) + row * scale, scale, scale);
      }
    }
    left += ADVANCE * scale;
  }
}

/** Splits text into as few lines as `wrap` does, but of nearly equal length. */
export function balanced(text: string, columns: number): string[] {
  const { length } = wrap(text, columns);
  let least = columns;
  while (least > 8 && wrap(text, least - 1).length === length) least--;
  return wrap(text, least);
}

/** Splits text into lines of at most `columns` characters. */
export function wrap(text: string, columns: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    if (line && line.length + word.length + 1 > columns) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(line);
  return lines;
}
