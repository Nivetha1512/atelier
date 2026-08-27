declare module "mixbox" {
  export const LATENT_SIZE: number;
  export function lerp(
    rgb1: number[] | string,
    rgb2: number[] | string,
    t: number,
  ): number[] | string;
  export function rgbToLatent(rgb: number[] | string): number[];
  export function latentToRgb(latent: number[]): number[];
  const mixbox: {
    LATENT_SIZE: number;
    lerp: typeof lerp;
    rgbToLatent: typeof rgbToLatent;
    latentToRgb: typeof latentToRgb;
  };
  export default mixbox;
}
