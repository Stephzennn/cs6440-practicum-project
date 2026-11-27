from sys import float_info

from fastapi import APIRouter

from models.ada_risk.ada_risk import INCREASED_RISK_THRESHOLD, ada_risk
from models.framingham.framingham import framingham_risk
from models.qdiabetes.qdiabetes import qdiabetes_risk

router = APIRouter(prefix="/api/risk", tags=["Risk"])

FRAMINGHAM_NUMERIC_FIELDS = (
    "age", "bmi", "systolic_bp", "diastolic_bp", "fasting_glucose", "hdl",
    "triglycerides",
)


def _require_inputs(inputs, *fields):
    missing = [field for field in fields if field not in inputs]
    if missing:
        raise ValueError(f"Missing required inputs: {', '.join(missing)}")


def _framingham_result(inputs):
    _require_inputs(inputs, "sex", "family_history", *FRAMINGHAM_NUMERIC_FIELDS)
    if inputs["sex"] not in ("Female", "Male"):
        raise ValueError("sex must be Female or Male")
    if inputs["family_history"] not in ("Yes", "No"):
        raise ValueError("family_history must be Yes or No")

    for field in FRAMINGHAM_NUMERIC_FIELDS:
        value = inputs[field]
        if type(value) not in (int, float) or not 0 < value <= float_info.max:
            raise ValueError(f"{field} must be a positive finite number")

    return {"value": f"{framingham_risk(inputs):.1%}"}


def _qdiabetes_result(inputs):
    _require_inputs(inputs, "sex", "age")
    if "fasting_glucose" not in inputs and "fpg" not in inputs:
        raise ValueError("Missing fasting glucose: provide fasting_glucose (mg/dL) or fpg (mmol/L)")
    return {"value": f"{qdiabetes_risk(inputs):.1%}"}


def _ada_result(inputs):
    required_fields = ("age", "sex", "bmi", "family_history", "hypertension_history", "physically_active")
    if inputs.get("sex") == "Female":
        required_fields += ("gestational_diabetes",)
    _require_inputs(inputs, *required_fields)

    score = ada_risk(inputs)
    return {
        "value": f"{score} / 10",
        "score": score,
        "level": "Increased" if score >= INCREASED_RISK_THRESHOLD else "Below threshold",
    }


def _model_result(calculate, inputs):
    try:
        return calculate(inputs)
    except ValueError as error:
        return {"value": None, "error": str(error)}


@router.post("")
def calculate_risk(inputs: dict):
    # Treat empty form fields as missing and keep explicit No or False answers.
    inputs = {
        field: value
        for field, value in inputs.items()
        if value is not None and (not isinstance(value, str) or value.strip())
    }
    return {
        "framingham": _model_result(_framingham_result, inputs),
        "qdiabetes_b": _model_result(_qdiabetes_result, inputs),
        "ada": _model_result(_ada_result, inputs),
    }
