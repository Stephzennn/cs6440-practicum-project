from fastapi import APIRouter, HTTPException

from services import fhir_client


router = APIRouter(prefix="/api/patients", tags=["FHIR patients"])


@router.get("")
def list_fhir_patients():
    return {"patients": fhir_client.list_patients()}


@router.get("/{patient_id}/risk-inputs")
def get_fhir_risk_inputs(patient_id: str):
    result = fhir_client.get_risk_inputs(patient_id)
    if result is None:
        raise HTTPException(404, "FHIR patient not found")
    return result
