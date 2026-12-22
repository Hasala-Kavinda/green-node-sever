import { request } from "../http";
import type { Company } from "./types";

export async function fetchCompanies(): Promise<Company[]> {
  const json = await request<{ data?: Company[] }>("/api/companies");
  return json.data || [];
}

export async function createCompany(data: {
  companyId?: string;
  name: string;
  location: string;
  description?: string;
}): Promise<Company> {
  const json = await request<{ data: Company }>("/api/companies", {
    method: "POST",
    body: data,
  });
  return json.data;
}
