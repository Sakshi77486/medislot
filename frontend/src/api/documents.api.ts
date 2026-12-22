import { API_BASE_URL, apiRequest, IS_DEMO_MODE } from './client';

export interface UploadedDocument {
  id: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  type: 'MEDICAL_REPORT' | 'PRESCRIPTION' | 'INVOICE' | 'CLINIC_DOCUMENT' | 'PROFILE_IMAGE' | 'OTHER';
  createdAt: string;
}

export const documentsApi = {
  async list(clinicId: string, patientId?: string): Promise<UploadedDocument[]> {
    if (IS_DEMO_MODE) return [];
    const params = new URLSearchParams({ clinicId });
    if (patientId) params.set('patientId', patientId);
    return apiRequest<UploadedDocument[]>(`/documents?${params.toString()}`);
  },
  async upload(input: {
    clinicId: string;
    clinicPatientId?: string;
    type: UploadedDocument['type'];
    file: File;
  }): Promise<UploadedDocument> {
    const form = new FormData();
    form.append('file', input.file);
    form.append('clinicId', input.clinicId);
    if (input.clinicPatientId) form.append('clinicPatientId', input.clinicPatientId);
    form.append('type', input.type);
    const response = await fetch(`${API_BASE_URL}/documents`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'X-Requested-With': 'MediSlot-Web' },
      body: form,
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => null);
      throw new Error(payload?.message || 'Unable to upload document.');
    }
    return response.json();
  },
  async download(documentId: string, fileName: string): Promise<void> {
    const response = await fetch(`${API_BASE_URL}/documents/${documentId}/download`, {
      credentials: 'include',
      headers: { 'X-Requested-With': 'MediSlot-Web' },
    });
    if (!response.ok) throw new Error('Unable to download document.');
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(objectUrl);
  },
  async remove(documentId: string): Promise<void> {
    await apiRequest(`/documents/${documentId}`, { method: 'DELETE' });
  },
};
