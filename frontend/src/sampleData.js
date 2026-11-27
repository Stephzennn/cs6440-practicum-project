// Hard-coded sample values (replace with apiGet calls later)
export const patient = { name: 'Rick Sanchez', age: 54, sex: 'Male', dob: '03/14/1972', mrn: '4827193' }

const yesNo = ['Yes', 'No']

// Loaded sample values use the field names accepted by the risk API.
export const inputs = [
  { key: 'age', label: 'Age', value: '54' },
  { key: 'sex', label: 'Sex', value: patient.sex, options: ['Male', 'Female'] },
  { key: 'bmi', label: 'BMI', value: '31.2' },
  { key: 'systolic_bp', label: 'Systolic BP (mmHg)', value: '138' },
  { key: 'diastolic_bp', label: 'Diastolic BP (mmHg)', value: '86' },
  { key: 'fasting_glucose', label: 'Fasting glucose (mg/dL)', value: '108' },
  { key: 'hdl', label: 'HDL (mg/dL)', value: '42' },
  { key: 'triglycerides', label: 'Triglycerides (mg/dL)', value: '168' },
  { key: 'family_history', label: 'Family history of diabetes', value: 'Yes', options: yesNo },
  // Example answers for the sample patient's ADA screening.
  { key: 'hypertension_history', label: 'Ever diagnosed with high blood pressure? (ADA)', value: 'No', options: yesNo },
  { key: 'physically_active', label: 'Physically active? (ADA)', value: 'Yes', options: yesNo },
  { key: 'gestational_diabetes', label: 'Ever diagnosed with gestational diabetes? (ADA)', value: null, options: yesNo, forSex: 'Female' },
  { key: 'hba1c', label: 'HbA1c (%, optional)', value: null },
  { key: 'waist_cm', label: 'Waist (cm, optional)', value: null },
]

export const models = [
  { id: 'qdiabetes_b', name: 'QDiabetes-2018 (Model B)', unit: '10-year risk' },
  { id: 'framingham', name: 'Framingham Offspring (2007)', unit: '8-year risk' },
  { id: 'ada', name: 'ADA Diabetes Risk Test', unit: 'Screening score (5+ = increased risk)' },
  { id: 'findrisc', name: 'FINDRISC', needs: 'waist size' },
  { id: 'qdiabetes_c', name: 'QDiabetes-2018 (Model C)', needs: 'HbA1c' },
]
