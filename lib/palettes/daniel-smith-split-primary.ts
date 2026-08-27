import { rgbToHex } from "@/lib/color/rgb";
import { MIXBOX } from "@/lib/palettes/mixbox-map";
import type { StoredColor, StoredPalette } from "@/lib/types";

export const DS_PALETTE_ID = "ds-essentials";

export const DS_FACTORY_COLORS: StoredColor[] = [
  {
    id: "ds-hansa-yellow-light",
    name: "Hansa Yellow Light",
    brand: "Daniel Smith",
    pigmentCodes: ["PY3"],
    hex: rgbToHex(MIXBOX.hansaYellow),
    mixboxRgb: MIXBOX.hansaYellow,
    transparency: "semi-transparent",
    granulating: false,
    staining: "low",
    temperature: "cool",
    mixboxApproximate: false,
  },
  {
    id: "ds-new-gamboge",
    name: "New Gamboge",
    brand: "Daniel Smith",
    pigmentCodes: ["PY97", "PY110"],
    hex: "#E8A317",
    transparency: "transparent",
    granulating: false,
    staining: "low",
    temperature: "warm",
    mixboxApproximate: true,
  },
  {
    id: "ds-pyrrol-scarlet",
    name: "Pyrrol Scarlet",
    brand: "Daniel Smith",
    pigmentCodes: ["PR255"],
    hex: rgbToHex(MIXBOX.cadmiumRed),
    mixboxRgb: MIXBOX.cadmiumRed,
    transparency: "semi-transparent",
    granulating: false,
    staining: "medium",
    temperature: "warm",
    mixboxApproximate: false,
  },
  {
    id: "ds-quinacridone-rose",
    name: "Quinacridone Rose",
    brand: "Daniel Smith",
    pigmentCodes: ["PV19"],
    hex: rgbToHex(MIXBOX.quinacridoneMagenta),
    mixboxRgb: MIXBOX.quinacridoneMagenta,
    transparency: "transparent",
    granulating: false,
    staining: "medium",
    temperature: "cool",
    mixboxApproximate: false,
  },
  {
    id: "ds-french-ultramarine",
    name: "French Ultramarine",
    brand: "Daniel Smith",
    pigmentCodes: ["PB29"],
    hex: rgbToHex(MIXBOX.ultramarineBlue),
    mixboxRgb: MIXBOX.ultramarineBlue,
    transparency: "transparent",
    granulating: true,
    staining: "medium",
    temperature: "warm",
    mixboxApproximate: false,
  },
  {
    id: "ds-phthalo-blue-gs",
    name: "Phthalo Blue (Green Shade)",
    brand: "Daniel Smith",
    pigmentCodes: ["PB15:3"],
    hex: rgbToHex(MIXBOX.phthaloBlue),
    mixboxRgb: MIXBOX.phthaloBlue,
    transparency: "transparent",
    granulating: false,
    staining: "high",
    temperature: "cool",
    mixboxApproximate: false,
  },
];

export const DS_FACTORY_IDS = DS_FACTORY_COLORS.map((c) => c.id);

export const DS_PALETTE: StoredPalette = {
  id: DS_PALETTE_ID,
  name: "Daniel Smith Essentials",
  brand: "Daniel Smith",
  builtIn: true,
  colorIds: [...DS_FACTORY_IDS],
  factoryColorIds: [...DS_FACTORY_IDS],
};
