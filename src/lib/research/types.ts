/** 权威资料检索的结果结构。 */

export interface ResearchReference {
  title: string;
  source: string;
  year: number | null;
  authors: string;
  snippet: string;
  url: string;
}

export interface ResearchResult {
  queries: string[];
  fetchedAt: number;
  references: ResearchReference[];
  /** 客户端侧的失败说明；服务端不返回此字段。 */
  error?: string;
}
