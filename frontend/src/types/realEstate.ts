export interface RealEstate {
  id: number;
  code: string;
  name: string;
  propertyType: string;
  neighborhood: string;
  blockNumber: string;
  parcelNumber: string;
  areaSqm: number;
  zoningStatus?: string;
  ownershipStatus: string;
  deedVolumePage?: string;
  departmentId?: number;
  departmentName?: string;
  allocationUnit?: string;
  allocationDate?: string;
  isLeased: number;
  tenantName?: string;
  leaseContractNo?: string;
  leaseStartDate?: string;
  leaseEndDate?: string;
  monthlyRentAmount?: number;
  annualRentAmount?: number;
  rentIncreaseRate?: number;
  ecrimisilStatus?: string;
  estimatedValue?: number;
  notes?: string;
  isActive: number;
  createdAt?: string;
  createdBy?: string;

  // TAKBİS, 2886 Kira & Ecrimisil Gelişmiş Alanları
  cadastreStatus?: string;
  cadastreVerifiedAt?: string;
  documentFileUrl?: string;
  cpiIncreaseRate?: number;
  lastEcrimisilAmount?: number;
  lastEcrimisilDate?: string;
}

export interface RealEstateRequest {
  code?: string;
  name: string;
  propertyType: string;
  neighborhood: string;
  blockNumber: string;
  parcelNumber: string;
  areaSqm: number;
  zoningStatus?: string;
  ownershipStatus?: string;
  deedVolumePage?: string;
  departmentId?: number;
  allocationUnit?: string;
  allocationDate?: string;
  isLeased?: number;
  tenantName?: string;
  leaseContractNo?: string;
  leaseStartDate?: string;
  leaseEndDate?: string;
  monthlyRentAmount?: number;
  annualRentAmount?: number;
  rentIncreaseRate?: number;
  ecrimisilStatus?: string;
  estimatedValue?: number;
  notes?: string;

  // TAKBİS, 2886 Kira & Ecrimisil Gelişmiş Alanları
  cadastreStatus?: string;
  cadastreVerifiedAt?: string;
  documentFileUrl?: string;
  cpiIncreaseRate?: number;
  lastEcrimisilAmount?: number;
  lastEcrimisilDate?: string;
}
