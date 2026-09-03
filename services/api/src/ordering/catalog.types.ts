export interface CatalogCategory {
  id: string;
  name: string;
  description: string;
  icon: string;
  accent: string;
}

export interface CatalogItem {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  tags: string[];
  imageUrl?: string;
  featured: boolean;
}
