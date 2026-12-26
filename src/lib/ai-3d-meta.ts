export interface DesignAdvisoryItem {
  level: "ok" | "tip" | "warning";
  title: string;
  detail: string;
}

export const INTERIOR_STYLES = [
  {
    id: "Japandi Minimalis",
    label: "Japandi Minimalis",
    desc: "Kayu hangat, dinding kapur netral, cahaya natural lembut",
  },
  {
    id: "Modern Luxury",
    label: "Modern Luxury",
    desc: "Aksen marmer/granit gelap, pencahayaan LED dramatis & mewah",
  },
  {
    id: "Scandinavian Hangat",
    label: "Scandinavian Hangat",
    desc: "Terang, lapang, lantai parket oak cerah & dekorasi tanaman",
  },
  {
    id: "Industrial Contemporary",
    label: "Industrial Contemporary",
    desc: "Beton ekspos halus, aksen besi hitam matte & kayu walnut",
  },
  {
    id: "Tropical Resort Wood",
    label: "Tropical Resort Wood",
    desc: "Nuansa villa kayu tropis elegan dengan cahaya matahari hangat",
  },
];

export const CAMERA_ANGLES = [
  "Perspektif 3/4 Ruangan",
  "Tampak Depan Simetris",
  "Isometrik Studio 3D",
  "Close-up Detail Material",
];
