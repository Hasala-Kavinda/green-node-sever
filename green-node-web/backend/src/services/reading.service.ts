import { CompanyService } from './company.service.js';
import { GreenhouseService } from './greenhouse.service.js';
import { DeviceService } from './device.service.js';
import { TelemetryService } from './telemetry.service.js';

/**
 * Backwards-compatible service facade delegating to domain services.
 */
export class ReadingService {
  static refreshDeviceStatuses = DeviceService.refreshDeviceStatuses.bind(DeviceService);
  static saveReading = TelemetryService.saveReading.bind(TelemetryService);
  static saveBatchReadings = TelemetryService.saveBatchReadings.bind(TelemetryService);
  static getReadings = TelemetryService.getReadings.bind(TelemetryService);
  static getLatestReading = TelemetryService.getLatestReading.bind(TelemetryService);
  static getStats = TelemetryService.getStats.bind(TelemetryService);

  static createCompany = CompanyService.createCompany.bind(CompanyService);
  static getCompanies = CompanyService.getCompanies.bind(CompanyService);
  static getCompanyById = CompanyService.getCompanyById.bind(CompanyService);

  static createGreenhouse = GreenhouseService.createGreenhouse.bind(GreenhouseService);
  static getGreenhouses = GreenhouseService.getGreenhouses.bind(GreenhouseService);
  static getGreenhouseOverview = GreenhouseService.getGreenhouseOverview.bind(GreenhouseService);
  static assignDeviceToGreenhouse = GreenhouseService.assignDeviceToGreenhouse.bind(GreenhouseService);

  static registerDevice = DeviceService.registerDevice.bind(DeviceService);
  static updateDevice = DeviceService.updateDevice.bind(DeviceService);
  static getDevices = DeviceService.getDevices.bind(DeviceService);
  static deleteDevice = DeviceService.deleteDevice.bind(DeviceService);
  static getDeviceById = DeviceService.getDeviceById.bind(DeviceService);
  static recordHeartbeat = DeviceService.recordHeartbeat.bind(DeviceService);
  static getDeviceHealth = DeviceService.getDeviceHealth.bind(DeviceService);
  static pingEspNode = DeviceService.pingEspNode.bind(DeviceService);
  static resetDatabase = DeviceService.resetDatabase.bind(DeviceService);
}
