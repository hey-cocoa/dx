export interface SelectionItem {
  catalogItemId: string;
  name: string;
  quantity: number;
  note?: string;
}

export interface DirectSelection {
  id: string;
  userId: string;
  nickname: string;
  items: SelectionItem[];
  status: 'SUBMITTED' | 'COMPLETED' | 'CANCELLED';
  createdAt: string;
  updatedAt: string;
}
