export type Target = 'pdf' | 'email' | 'web';

export type FieldType = 'text' | 'date' | 'number' | 'money' | 'percent' | 'nip' | 'address' | 'iban' | 'array' | 'object';

export interface SchemaField {
  key: string;
  label: string;
  type: FieldType;
  children?: SchemaField[];
}

export type Inline =
  | { t: 'text'; v: string; b?: boolean }
  | { t: 'var'; path: string; b?: boolean }
  | { t: 'fx'; id: string; b?: boolean }
  | { t: 'expr'; src: string; label: string; fmt?: FieldType; b?: boolean }
  | { t: 'page' }
  | { t: 'pages' };

export type FormatStep =
  | { kind: 'round'; digits: number }
  | { kind: 'money'; currency: string }
  | { kind: 'number'; digits: number }
  | { kind: 'percent' }
  | { kind: 'date'; style?: 'short' | 'long' }
  | { kind: 'words'; currency: string }
  | { kind: 'upper' };

export interface ComputedField {
  id: string;
  label: string;
  expr: string;
  scope?: string;
  steps: FormatStep[];
  note?: string;
  fmt?: FieldType;
}

export type CondOp = 'gt' | 'gte' | 'lt' | 'lte' | 'eq' | 'neq' | 'empty' | 'notEmpty';

export interface CondRule {
  left: string;
  op: CondOp;
  right: string;
}

export interface Condition {
  join: 'and' | 'or';
  rules: CondRule[];
  otherwise: 'hide' | 'alt';
  alt?: Block[];
}

export type TextVariant = 'title' | 'h2' | 'h3' | 'body' | 'strong' | 'label' | 'small' | 'amount';

export interface BlockStyle {
  align?: 'left' | 'center' | 'right';
  color?: string;
  background?: string;
  padding?: number;
  marginTop?: number;
  marginBottom?: number;
  gap?: number;
  border?: 'none' | 'line' | 'box' | 'hatch';
  backgroundImage?: string;
  radius?: number;
  darkColor?: string;
  fontSize?: number;
  lineHeight?: number;
  fontWeight?: number;
  maxWidth?: number;
  padX?: number;
  hidden?: boolean;
  direction?: 'row' | 'column';
  cols?: number;
  stack?: boolean;
  width?: number;
  height?: number;
  fullWidth?: boolean;
  bp?: Partial<Record<'tablet' | 'mobile', Omit<BlockStyle, 'bp'>>>;
}

interface BlockBase {
  id: string;
  name?: string;
  condition?: Condition;
  keepTogether?: boolean;
  style?: BlockStyle;
}

export interface SectionBlock extends BlockBase {
  type: 'section';
  children: Block[];
  repeat?: { source: string; itemName: string };
  bgFrom?: string;
}

export interface ColumnsBlock extends BlockBase {
  type: 'columns';
  widths: number[];
  columns: Block[][];
}

export interface TextBlock extends BlockBase {
  type: 'text';
  variant: TextVariant;
  content: Inline[];
}

export interface LogoBlock extends BlockBase {
  type: 'logo';
  title: Inline[];
  subtitle: Inline[];
}

export interface TableColumn {
  id: string;
  header: string;
  cell: Inline[];
  align: 'left' | 'right' | 'center';
  width: number;
}

export interface TableBlock extends BlockBase {
  type: 'table';
  source: string;
  itemName: string;
  sort?: { by: string; dir: 'asc' | 'desc' };
  filter?: string;
  columns: TableColumn[];
  footer?: { label: string; cells: Record<string, Inline[]> };
  repeatHeader: boolean;
  noSplitRow: boolean;
  minRows: number;
  whenEmpty: 'hide' | 'message';
  rowLine: boolean;
  carryOver?: string;
  hideHeader?: boolean;
  limit?: number;
}

export interface QrBlock extends BlockBase {
  type: 'qr';
  value: string;
  label: Inline[];
  caption: Inline[];
}

export interface DividerBlock extends BlockBase {
  type: 'divider';
}

export interface SpacerBlock extends BlockBase {
  type: 'spacer';
  height: number;
}

export interface ButtonBlock extends BlockBase {
  type: 'button';
  label: Inline[];
  href: string;
  vml?: boolean;
  full?: boolean;
  variant?: 'solid' | 'outline';
}

export interface NavBlock extends BlockBase {
  type: 'nav';
  title: Inline[];
  links: string[];
}

export interface ImageBlock extends BlockBase {
  type: 'image';
  src: string;
  alt: string;
  width: number;
  href?: string;
}

export type Block = SectionBlock | ColumnsBlock | TextBlock | LogoBlock | TableBlock | QrBlock | DividerBlock | SpacerBlock | ButtonBlock | ImageBlock | NavBlock;
export type BlockType = Block['type'];

export interface Brand {
  name: string;
  primary: string;
  accent: string;
  ink: string;
  muted: string;
  line: string;
  font: string;
  logoText: string;
}

export interface PageSetup {
  size: 'A4' | 'Letter';
  margin: number;
  header: Block[];
  headerNext: Block[];
  footer: Block[];
}

export interface Dataset {
  id: string;
  name: string;
  data: Record<string, unknown>;
}

export interface EmailSettings {
  subject: Inline[];
  preheader: Inline[];
  fromName: string;
  fromEmail: string;
  width: number;
  background: string;
  fallbackFont: 'Arial' | 'Helvetica' | 'Georgia' | 'Verdana';
  dismissed: string[];
}

export interface FormaDocument {
  id: string;
  title: string;
  target: Target;
  schema: SchemaField[];
  computed: ComputedField[];
  datasets: Dataset[];
  brand: Brand;
  page: PageSetup;
  body: Block[];
  email?: EmailSettings;
}
