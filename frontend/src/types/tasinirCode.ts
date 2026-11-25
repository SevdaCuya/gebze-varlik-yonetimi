export interface TasinirCode {
  id: number;
  fullCode: string;
  parentCode?: string | null;
  accountCode: string;
  accountGroup: string;
  levelDepth: number;
  level1Code?: string | null;
  level2Code?: string | null;
  level3Code?: string | null;
  level4Code?: string | null;
  level5Code?: string | null;
  name: string;
  fullPath?: string;
  isLeaf: boolean;
}

export interface TasinirAccountGroupCount {
  accountCode: string;
  accountGroup: string;
  totalCount: number;
  leafCount: number;
}

export interface TasinirCodeSummary {
  totalCount: number;
  leafCount: number;
  groups: TasinirAccountGroupCount[];
}
