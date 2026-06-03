// frontend/src/services/licenseApi.ts
import { api } from './api';

export interface LicenseStatus {
  machine_code: string;   // XXXX-XXXX-XXXX-XXXX
  is_activated: boolean;
  trial_days_left: number | null;
  is_expired: boolean;
}

export interface ActivateResponse {
  message: string;
  status: LicenseStatus;
}

export async function fetchLicenseStatus(): Promise<LicenseStatus> {
  const res = await api.get<LicenseStatus>('/license/status');
  return res.data;
}

export async function activateLicense(licenseKey: string): Promise<ActivateResponse> {
  const res = await api.post<ActivateResponse>('/license/activate', {
    license_key: licenseKey,
  });
  return res.data;
}
