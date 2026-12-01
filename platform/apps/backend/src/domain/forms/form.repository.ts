import type { FormField, FormVersion, QuotationForm } from './form';
import { Versioned } from '../shared/repository';

// ---------------------------------------------------------------------------
export type FieldWrite = Partial<Omit<FormField, 'id' | 'formId' | 'version'>>;

export interface FormRepository {
  listForms(): Promise<(QuotationForm & { fieldCount: number; latestVersionNo: number | null })[]>;
  findForm(idOrKey: string): Promise<QuotationForm | null>;
  createForm(data: Pick<QuotationForm, 'key' | 'name' | 'description' | 'successMessage'>): Promise<QuotationForm>;
  updateForm(
    id: string,
    expectedVersion: number,
    patch: Partial<Pick<QuotationForm, 'name' | 'description' | 'successMessage' | 'isActive' | 'currentVersionId'>>,
  ): Promise<Versioned<QuotationForm>>;
  listFields(formId: string): Promise<FormField[]>;
  findField(id: string): Promise<FormField | null>;
  createField(formId: string, data: FieldWrite & Pick<FormField, 'key' | 'label' | 'type'>): Promise<FormField>;
  updateField(id: string, expectedVersion: number, patch: FieldWrite): Promise<Versioned<FormField>>;
  deleteField(id: string): Promise<boolean>;
  reorderFields(formId: string, order: { id: string; sortOrder: number }[]): Promise<void>;
  latestVersion(formId: string): Promise<FormVersion | null>;
  findVersion(id: string): Promise<FormVersion | null>;
  listVersions(formId: string): Promise<FormVersion[]>;
  insertVersion(v: Omit<FormVersion, 'id' | 'publishedAt'>): Promise<FormVersion>;
  /** Key used by any published version (rename/delete would orphan stored answers). */
  isKeyPublished(formId: string, key: string): Promise<boolean>;
}
