"""American Diabetes Association Diabetes Risk Test for adults.

The scoring uses Bang et al. (Ann Intern Med. 2009;151:775–783, Table 2)
and the ADA worksheet's points for physical inactivity and gestational
diabetes. The BMI cutoffs correspond to the worksheet's weight categories.
"""

from math import isfinite
from numbers import Real


AGE_POINT_THRESHOLDS = (40, 50, 60)
BMI_POINT_THRESHOLDS = (25, 30, 40)
INCREASED_RISK_THRESHOLD = 5


def _finite_number(value, field):
    if isinstance(value, bool) or not isinstance(value, Real):
        raise ValueError(f"{field} must be a finite number")
    try:
        number = float(value)
    except OverflowError as exc:
        raise ValueError(f"{field} must be a finite number") from exc
    if not isfinite(number):
        raise ValueError(f"{field} must be a finite number")
    return number


def _yes_no(value, field):
    if isinstance(value, bool):
        return value
    if isinstance(value, str):
        answer = value.strip().lower()
        if answer in ("yes", "no"):
            return answer == "yes"
    raise ValueError(f"{field} must be Yes, No, True, or False")


def ada_risk(patient):
    """Return the ADA screening score (0 to 10) for one patient (dict).

    Provide age in years, sex ("Male" or "Female"), and BMI in kg/m².
    family_history means diabetes in a parent or sibling.
    hypertension_history means a prior diagnosis of high blood pressure.
    Provide physically_active and, for female patients, gestational_diabetes
    (history of diagnosis). The yes/no fields accept booleans or strings
    "Yes" and "No".
    """
    age = _finite_number(patient.get("age"), "age")
    bmi = _finite_number(patient.get("bmi"), "bmi")
    sex = patient.get("sex")

    if age < 0:
        raise ValueError("age must be nonnegative")
    if bmi <= 0:
        raise ValueError("bmi must be positive")
    if not isinstance(sex, str) or sex not in ("Female", "Male"):
        raise ValueError("sex must be Female or Male")

    family_history = _yes_no(patient.get("family_history"), "family_history")
    hypertension_history = _yes_no(patient.get("hypertension_history"), "hypertension_history")
    physically_active = _yes_no(patient.get("physically_active"), "physically_active")
    gestational_diabetes = False
    if sex == "Female":
        gestational_diabetes = _yes_no(patient.get("gestational_diabetes"), "gestational_diabetes")

    # Each age and BMI cutoff reached adds one point.
    age_points = sum(age >= threshold for threshold in AGE_POINT_THRESHOLDS)
    bmi_points = sum(bmi >= threshold for threshold in BMI_POINT_THRESHOLDS)
    return (
        age_points
        + bmi_points
        + int(sex == "Male")
        + int(gestational_diabetes)
        + int(family_history)
        + int(hypertension_history)
        + int(not physically_active)
    )


if __name__ == "__main__":
    import json
    from pathlib import Path

    # Use the shared dummy patient with example answers for the ADA questions.
    sample_path = Path(__file__).resolve().parents[2] / "data" / "sample_patient.json"
    patient = json.loads(sample_path.read_text(encoding="utf-8"))[0]
    patient.update(hypertension_history=False, physically_active=True)

    score = ada_risk(patient)
    print(f"ADA diabetes risk score: {score} / 10")
    if score >= INCREASED_RISK_THRESHOLD:
        print("Increased risk")
