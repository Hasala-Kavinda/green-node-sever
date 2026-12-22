import { Company, ICompany } from '../models/Company.js';
import { Greenhouse } from '../models/Greenhouse.js';
import { broadcast } from './websocket.service.js';
import { LoggerService } from './logger.service.js';
import { AppError } from '../utils/errors.js';
import type { CreateCompanyInput } from '../schemas/reading.schema.js';

export class CompanyService {
  /**
   * Register a new Company (Name & Location).
   */
  static async createCompany(input: CreateCompanyInput): Promise<ICompany> {
    const companyId = input.companyId.toLowerCase();
    const existing = await Company.findOne({ companyId });
    if (existing) {
      throw new AppError(`Company with ID "${companyId}" already exists.`, 409);
    }

    const company = await Company.create({
      companyId,
      name: input.name.trim(),
      location: input.location.trim(),
      description: input.description?.trim()
    });

    await LoggerService.recordLog({
      level: 'success',
      category: 'system',
      message: `Registered Company "${company.name}" at location "${company.location}" (${company.companyId})`,
      details: { companyId: company.companyId, name: company.name, location: company.location }
    });

    broadcast('company_registered', company);

    return company;
  }

  /**
   * List all registered Companies with counts of their greenhouses.
   */
  static async getCompanies() {
    const companies = await Company.find().sort({ name: 1 }).lean();

    return Promise.all(
      companies.map(async (comp) => {
        const greenhouses = await Greenhouse.find({ companyId: comp.companyId }).lean();
        return {
          ...comp,
          totalGreenhouses: greenhouses.length,
          greenhouses: greenhouses.map((gh) => ({
            greenhouseId: gh.greenhouseId,
            name: gh.name,
            plant: gh.plant,
            assignedDevicesCount: gh.assignedDeviceIds.length
          }))
        };
      })
    );
  }

  /**
   * Get single company by ID.
   */
  static async getCompanyById(companyId: string) {
    const company = await Company.findOne({ companyId: companyId.toLowerCase() }).lean();
    if (!company) return null;

    const greenhouses = await Greenhouse.find({ companyId: company.companyId }).lean();
    return {
      ...company,
      totalGreenhouses: greenhouses.length,
      greenhouses
    };
  }
}
