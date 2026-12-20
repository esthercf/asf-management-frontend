/** The values printed on every short-term work notification of the edition (matches the backend DTO) */
export interface ShortTermWorkSettingsDto {
    companyName: string
    cassNumber: string
    companyPhone: string
    workType: string
    cnoCode: string
    /** DD/MM/YYYY, as printed on the form */
    startDate: string
    /** DD/MM/YYYY, as printed on the form */
    endDate: string
    workAddress: string
    placeAndDate: string
}

/** One wrong row of the uploaded Excel (the backend names the row and the column, never the value) */
export interface DocumentRowError {
  row: number
  reason: string
}