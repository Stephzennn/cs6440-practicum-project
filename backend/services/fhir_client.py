"""Read Synthea FHIR R4 records from the local dataset or the bundled demo."""

import json
import logging
from datetime import date, datetime, timezone
from functools import lru_cache
from math import isfinite

from data import DATA_DIR


FHIR_DATA_DIR = DATA_DIR / "fhir"
FHIR_DEMO_DIR = DATA_DIR.parent / "fhir_demo"
LOINC = "http://loinc.org"
SNOMED = "http://snomed.info/sct"
FINAL_STATUSES = {"final", "amended", "corrected"}
BP_FIELDS = {"systolic_bp", "diastolic_bp"}
MEASUREMENTS = {
    "39156-5": ("bmi", "kg/m2"),
    "8480-6": ("systolic_bp", "mm[Hg]"),
    "8462-4": ("diastolic_bp", "mm[Hg]"),
    "2085-9": ("hdl", "mg/dL"),
    "2571-8": ("triglycerides", "mg/dL"),
    "4548-4": ("hba1c", "%"),
    "8280-0": ("waist_cm", "cm"),
    "1558-6": ("fasting_glucose", "mg/dL"),
    "14771-0": ("fasting_glucose", "mg/dL"),
}
UNIT_ALIASES = {"kg/m²": "kg/m2", "mmHg": "mm[Hg]", "mg/dl": "mg/dL", "mmol/l": "mmol/L"}
UNIT_FACTORS = {("fasting_glucose", "mmol/L"): 18, ("waist_cm", "[in_i]"): 2.54}
HISTORY_CODES = {
    "hypertension_history": {"59621000", "38341003"},
    "gestational_diabetes": {"11687002"},
}

logger = logging.getLogger(__name__)


def _read_entries(path):
    with path.open(encoding="utf-8") as source:
        bundle = json.load(source)
    if not isinstance(bundle, dict) or bundle.get("resourceType") != "Bundle":
        return []
    return [entry for entry in bundle.get("entry", []) if "resource" in entry]


def _patient_summary(patient):
    names = patient.get("name", [])
    name = next((item for item in names if item.get("use") == "official"), (names or [{}])[0])
    return {
        "id": patient["id"],
        "name": name.get("text") or " ".join([*name.get("given", []), name.get("family", "")]).strip(),
        "dob": patient.get("birthDate"),
    }


@lru_cache(maxsize=2)
def _patient_index(files):
    # Cache patient summaries and paths. The full bundles are read one at a time.
    index = {}
    for path, _ in files:
        try:
            entries = _read_entries(path)
        except (OSError, ValueError):
            logger.warning("Unable to read Synthea bundle %s", path.name)
            continue
        for entry in entries:
            patient = entry["resource"]
            if patient.get("resourceType") == "Patient" and patient.get("id"):
                index[patient["id"]] = (path, _patient_summary(patient))
    return index


def _index():
    for directory in (FHIR_DATA_DIR, FHIR_DEMO_DIR):
        files = tuple((path, path.stat().st_mtime_ns) for path in sorted(directory.glob("*.json")))
        index = _patient_index(files)
        if index:
            return index
    return {}


def list_patients():
    patients = [patient for _, patient in _index().values()]
    return sorted(patients, key=lambda patient: (patient["name"].casefold(), patient["id"]))


def _timestamp(value):
    if not value:
        return None
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None
    return parsed.astimezone(timezone.utc) if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)


def _resource_date(resource):
    period = resource.get("effectivePeriod") or resource.get("period", {})
    return _timestamp(resource.get("effectiveDateTime") or period.get("end") or period.get("start"))


def _codes(concept, system):
    return {coding.get("code") for coding in concept.get("coding", []) if coding.get("system") == system}


def _read_measurements(resources, assessment_date):
    latest = {}
    for resource in resources:
        if resource.get("resourceType") != "Observation" or resource.get("status") not in FINAL_STATUSES:
            continue
        timestamp = _resource_date(resource)
        if timestamp is None or timestamp.date() > assessment_date:
            continue

        measurements = {}
        for observation in [resource, *resource.get("component", [])]:
            quantity = observation.get("valueQuantity", {})
            value = quantity.get("value")
            if type(value) not in (int, float) or not isfinite(value):
                continue
            source_unit = quantity.get("code") or quantity.get("unit")
            source_unit = UNIT_ALIASES.get(source_unit, source_unit)
            for code in _codes(observation.get("code", {}), LOINC) & MEASUREMENTS.keys():
                field, unit = MEASUREMENTS[code]
                factor = 1 if source_unit == unit else UNIT_FACTORS.get((field, source_unit))
                if factor is not None:
                    measurements[field] = {"value": value * factor, "unit": unit}

        for field, reading in measurements.items():
            # Keep the systolic and diastolic values from the same panel.
            if field in BP_FIELDS and not BP_FIELDS <= measurements.keys():
                continue
            if field not in latest or timestamp > latest[field][0]:
                latest[field] = (timestamp, {**reading, "date": timestamp.date().isoformat()})

    return {field: reading for field, (_, reading) in latest.items()}


def get_risk_inputs(patient_id):
    match = _index().get(patient_id)
    if match is None:
        return None
    path, summary = match
    try:
        entries = _read_entries(path)
    except FileNotFoundError:
        return None
    owner = next((
        entry for entry in entries
        if entry["resource"].get("id") == patient_id and entry["resource"].get("resourceType") == "Patient"
    ), None)
    if owner is None:
        return None
    patient = owner["resource"]
    references = {owner.get("fullUrl"), f"Patient/{patient_id}", f"urn:uuid:{patient_id}"}
    resources = [
        entry["resource"] for entry in entries
        if (reference := entry["resource"].get("subject", {}).get("reference"))
        and (reference in references or reference.endswith(f"/Patient/{patient_id}"))
    ]

    today = date.today()
    assessment_date = max((
        timestamp.date()
        for resource in resources
        if resource.get("resourceType") in {"Encounter", "Observation"}
        and (timestamp := _resource_date(resource)) is not None
        and timestamp.date() <= today
    ), default=today)

    birth_date = _timestamp(summary["dob"])
    age = None
    if birth_date and birth_date.date() <= assessment_date:
        birthday_passed = (assessment_date.month, assessment_date.day) >= (birth_date.month, birth_date.day)
        age = assessment_date.year - birth_date.year - int(not birthday_passed)

    # Synthea's administrative gender supplies the sex category for this demo.
    sex = {"male": "Male", "female": "Female"}.get(patient.get("gender"))
    measurements = _read_measurements(resources, assessment_date)
    inputs = {"age": age, "sex": sex, **{field: reading["value"] for field, reading in measurements.items()}}
    for resource in resources:
        if resource.get("resourceType") != "Condition":
            continue
        verification = resource.get("verificationStatus", {})
        if any(coding.get("code") in {"refuted", "entered-in-error", "unconfirmed", "provisional", "differential"}
               for coding in verification.get("coding", [])):
            continue
        onset = _timestamp(resource.get("onsetDateTime") or resource.get("recordedDate"))
        if onset and onset.date() > assessment_date:
            continue
        diagnosis = _codes(resource.get("code", {}), SNOMED)
        for field, accepted_codes in HISTORY_CODES.items():
            if diagnosis & accepted_codes:
                inputs[field] = "Yes"

    return {
        "patient": {**summary, "age": age, "sex": sex},
        "assessment_date": assessment_date.isoformat(),
        "inputs": inputs,
        "measurements": measurements,
    }
