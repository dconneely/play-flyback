import type { Level, MachineId, Side } from "../types.ts";
import { atom } from "./atom.ts";
import { electron } from "./electron.ts";
import { mastersys } from "./mastersys.ts";
import { mk6 } from "./mk6.ts";
import { pcw } from "./pcw.ts";
import { vic20 } from "./vic20.ts";
import { zx81 } from "./zx81.ts";

export const LEVELS: Record<MachineId, (side: Side) => Level> = {
  mk6,
  zx81,
  atom,
  vic20,
  electron,
  mastersys,
  pcw,
};
