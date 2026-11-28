import type { Request, Response } from 'express';
import { CompanyService } from '../services/company.service.js';
import { createCompanySchema } from '../schemas/reading.schema.js';
import { AppError, asyncHandler, getRouteParam } from '../utils/errors.js';

export const createCompany = asyncHandler(async (req: Request, res: Response) => {
  const validatedData = createCompanySchema.parse(req.body);
  const company = await CompanyService.createCompany(validatedData);
  res.status(201).json({
    success: true,
    message: `Company "${company.name}" registered at "${company.location}"`,
    data: company
  });
});

export const getCompanies = asyncHandler(async (_req: Request, res: Response) => {
  const companies = await CompanyService.getCompanies();
  res.json({
    success: true,
    count: companies.length,
    data: companies
  });
});

export const getCompanyById = asyncHandler(async (req: Request, res: Response) => {
  const companyId = getRouteParam(req.params.companyId);
  if (!companyId) {
    throw new AppError('companyId parameter is required', 400);
  }
  const company = await CompanyService.getCompanyById(companyId);
  if (!company) {
    throw new AppError('Company not found', 404);
  }
  res.json({ success: true, data: company });
});
