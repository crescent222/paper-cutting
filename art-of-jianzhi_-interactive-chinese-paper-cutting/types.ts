
export enum PaperShape {
  RECTANGLE = 'Rectangle',
  CIRCLE = 'Circle',
  HEXAGON = 'Hexagon',
  PENTAGON = 'Pentagon',
}

export enum FoldingPattern {
  NONE = 'None',
  RECT_2 = '2-Fold (Rect)',
  RECT_4 = '4-Fold (Rect)',
  CIRCLE_4 = '4-Fold (Circle)',
  CIRCLE_6 = '6-Fold (Circle)',
  CIRCLE_8 = '8-Fold (Circle)',
  HEX_6 = '6-Fold (Hex)',
  PENT_5 = '5-Fold (Pent)',
}

export enum ViewMode {
  FOLDED = 'Folded',
  EXPANDED = 'Expanded',
}

export interface Point {
  x: number;
  y: number;
}

export interface CutPath {
  points: Point[];
  id: string;
}

export interface Stencil {
  image: HTMLImageElement;
  x: number;
  y: number;
  scale: number;
  rotation: number;
}

export interface AppState {
  paperColor: string;
  shape: PaperShape;
  folding: FoldingPattern;
  viewMode: ViewMode;
  cuts: CutPath[];
}
