import { Router } from 'express';
import * as TelemetryController from '../controllers/telemetry.controller.js';
import * as CompanyController from '../controllers/company.controller.js';
import * as GreenhouseController from '../controllers/greenhouse.controller.js';
import * as DeviceController from '../controllers/device.controller.js';
import * as LogController from '../controllers/log.controller.js';

const router = Router();

// Sensor readings ingestion (Strict registration gatekeeper)
router.post('/devices/:deviceId/readings', TelemetryController.createReading);
router.post('/readings/:deviceId', TelemetryController.createReading);
router.post('/readings', TelemetryController.createReading);
router.post('/readings/batch', TelemetryController.createBatchReadings);

// Sensor readings queries
router.get('/readings', TelemetryController.getReadings);
router.get('/readings/latest', TelemetryController.getLatestReading);
router.get('/readings/stats', TelemetryController.getStats);

// Company management
router.post('/companies', CompanyController.createCompany);
router.get('/companies', CompanyController.getCompanies);
router.get('/companies/:companyId', CompanyController.getCompanyById);

// Greenhouse hierarchy management (under registered Company)
router.post('/greenhouses', GreenhouseController.createGreenhouse);
router.get('/greenhouses', GreenhouseController.getGreenhouses);
router.get('/greenhouses/:greenhouseId/overview', GreenhouseController.getGreenhouseOverview);
router.post('/greenhouses/:greenhouseId/assign', GreenhouseController.assignDeviceToGreenhouse);

// Device registration & metadata
router.post('/devices', DeviceController.registerDevice);
router.get('/devices', DeviceController.getDevices);
router.get('/devices/:deviceId', DeviceController.getDeviceById);
router.put('/devices/:deviceId', DeviceController.updateDevice);
router.delete('/devices/:deviceId', DeviceController.deleteDevice);

// ESP Health & Liveness Checking
router.post('/devices/:deviceId/heartbeat', DeviceController.recordHeartbeat);
router.get('/devices/:deviceId/health', DeviceController.getDeviceHealth);
router.get('/devices/:deviceId/ping', DeviceController.pingDevice);
router.post('/devices/:deviceId/ping', DeviceController.pingDevice);

// Database Reset & Initialize First Node
router.post('/reset', DeviceController.resetDatabase);

// System & Sensor Logs
router.get('/logs', LogController.getLogs);
router.delete('/logs', LogController.clearLogs);

export default router;
