import { apiRequest, IS_DEMO_MODE } from './client';

export interface MedicineReminder {
  id: string;
  medicineName: string;
  schedule: string[];
  startDate: string;
  endDate: string;
  beforeFood: boolean;
  instructions?: string;
  isActive: boolean;
}

export const medicineRemindersApi = {
  async list(): Promise<MedicineReminder[]> {
    if (IS_DEMO_MODE) return [];
    return apiRequest<MedicineReminder[]>('/medicine-reminders');
  },
  async create(input: {
    medicineName: string;
    schedule: string[];
    startDate: string;
    endDate: string;
    beforeFood?: boolean;
    instructions?: string;
  }): Promise<MedicineReminder> {
    return apiRequest<MedicineReminder>('/medicine-reminders', { method: 'POST', body: input });
  },
  async setActive(reminderId: string, isActive: boolean): Promise<MedicineReminder> {
    return apiRequest<MedicineReminder>(`/medicine-reminders/${reminderId}`, {
      method: 'PATCH',
      body: { isActive },
    });
  },
};
