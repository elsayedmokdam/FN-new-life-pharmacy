export interface ApiResponse<T = undefined> {
  message: string;
  status: number;
  data: T;
  issues?: string[];
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  unreadCount?: number;
}

export interface Paginated<T> {
  count: number;
  data: T[];
  meta: PaginationMeta;
}

export interface PaginationParams {
  page?: string | number;
  limit?: string | number;
  sort?: string;
}

export interface ListParams extends PaginationParams {
  search?: string;
}
