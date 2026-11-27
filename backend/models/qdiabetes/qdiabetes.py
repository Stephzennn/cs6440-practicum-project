"""QDiabetes-2018 Model B for 10-year type 2 diabetes risk.

Python adaptation of the accompanying QDR2018B.R.
"""

# Copyright (C) 2020 University of Oxford
# SPDX-License-Identifier: AGPL-3.0-or-later

from math import exp, isfinite, log, sqrt
from numbers import Real
from warnings import warn


ETHNICITY_COEFFICIENTS = {
    "Female": {
        "WhiteNA": 0.0,
        "Indian": 0.9898906127239111,
        "Pakistani": 1.2511504196326508,
        "Bangladeshi": 1.493475756819612,
        "OtherAsian": 0.96738874345659664,
        "BlackCaribbean": 0.48446445195931781,
        "BlackAfrican": 0.47842149553601027,
        "Chinese": 0.75209462708055774,
        "Other": 0.40508807415414244,
    },
    "Male": {
        "WhiteNA": 0.0,
        "Indian": 1.0081475800686235,
        "Pakistani": 1.3359138425778705,
        "Bangladeshi": 1.4815419524892652,
        "OtherAsian": 1.0384996851820663,
        "BlackCaribbean": 0.52023480708875247,
        "BlackAfrican": 0.85796734182585588,
        "Chinese": 0.64131089607656155,
        "Other": 0.48383402208215048,
    },
}

SMOKING_COEFFICIENTS = {
    "Female": {
        "Non": 0.0,
        "Ex": 0.037415630723696323,
        "Light": 0.22529736725144828,
        "Moderate": 0.30997364280236628,
        "Heavy": 0.43619421394964175,
    },
    "Male": {
        "Non": 0.0,
        "Ex": 0.11194757923641625,
        "Light": 0.31101320954122047,
        "Moderate": 0.33288984693260421,
        "Heavy": 0.42570690269419931,
    },
}

# Binary predictors in the same order as the R model.
BINARY_COEFFICIENTS = {
    "Female": {
        "apsy": 0.47483785502538534,  # Atypical antipsychotic use
        "ster": 0.37679334437547285,  # Corticosteroid use
        "cvd": 0.19672615680665251,  # Cardiovascular disease
        "gdm": 1.0689325033692647,  # History of gestational diabetes
        "learn": 0.45422934089510347,  # Learning disability
        "psy": 0.16161718890842605,  # Schizophrenia or bipolar disorder
        "pcos": 0.35653657895767171,  # Polycystic ovary syndrome
        "stat": 0.58092873827186675,  # Statin use
        "htn": 0.28366320201229073,  # Treated hypertension
        "fhdm": 0.45221497662061116,  # Diabetes in a first-degree relative
    },
    "Male": {
        "apsy": 0.44179340888895774,
        "ster": 0.34135473483394541,
        "cvd": 0.21589774543727566,
        "learn": 0.40128850275853001,
        "psy": 0.21817693913997793,
        "stat": 0.51476576001117347,
        "htn": 0.24672092874070373,
        "fhdm": 0.57494373339875127,
    },
}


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


def _model_bmi(patient):
    bmi = patient.get("bmi")
    height = patient.get("ht")
    weight = patient.get("wt")

    if bmi is None:
        if height is None or weight is None:
            raise ValueError("Provide either bmi or ht and wt")
        height = _finite_number(height, "ht (meters)")
        weight = _finite_number(weight, "wt (kilograms)")
        if not 1.4 <= height <= 2.1 or not 40 <= weight <= 180:
            raise ValueError("ht must be 1.4 to 2.1 meters and wt must be 40 to 180 kg")
        bmi = weight / height**2
    else:
        if height is not None or weight is not None:
            raise ValueError("Provide either bmi or ht and wt")
        bmi = _finite_number(bmi, "bmi")

    if not 40 / 2.1**2 <= bmi <= 180 / 1.4**2:
        raise ValueError("bmi is outside the valid input range")

    model_bmi = min(max(bmi, 20), 40)
    if bmi != model_bmi:
        warn(f"BMI {bmi:g} is outside 20 to 40. Using {model_bmi:g}.", stacklevel=3)
    return model_bmi


def qdiabetes_risk(patient):
    """Return the 10-year Model B risk (0 to 1) for one patient (dict).

    Provide sex, age, and either bmi or ht (meters) and wt (kg). Use fpg
    for fasting plasma glucose in mmol/L, or the project's fasting_glucose
    field in mg/dL. Optional ethn, smoke, tds (Townsend score), and binary
    predictors use the R model defaults. If fhdm is omitted, family_history
    may supply "Yes" or "No" for diabetes in a first-degree relative.
    """
    sex = patient.get("sex")
    age = _finite_number(patient.get("age"), "age")
    ethnicity = patient.get("ethn", "WhiteNA")
    smoking = patient.get("smoke", "Non")
    townsend = _finite_number(patient.get("tds", 0), "tds")

    if not isinstance(sex, str) or sex not in ("Female", "Male"):
        raise ValueError("sex must be Female or Male")
    if not isinstance(ethnicity, str) or ethnicity not in ETHNICITY_COEFFICIENTS[sex]:
        raise ValueError("ethn must be a QDiabetes ethnicity category")
    if not isinstance(smoking, str) or smoking not in SMOKING_COEFFICIENTS[sex]:
        raise ValueError("smoke must be Non, Ex, Light, Moderate, or Heavy")
    if not 25 <= age < 85:
        raise ValueError("age must be at least 25 and below 85 years")
    if not -8 <= townsend <= 14:
        raise ValueError("tds must be between -8 and 14")

    fpg = patient.get("fpg")
    fasting_glucose = patient.get("fasting_glucose")
    if fpg is not None and fasting_glucose is not None:
        raise ValueError("Provide either fpg (mmol/L) or fasting_glucose (mg/dL)")
    if fpg is None:
        fpg = _finite_number(fasting_glucose, "fasting_glucose (mg/dL)") / 18
    else:
        fpg = _finite_number(fpg, "fpg (mmol/L)")
    if not 2 <= fpg < 7:
        raise ValueError("Fasting plasma glucose must be at least 2 and below 7 mmol/L")

    flags = {field: patient.get(field, False) for field in BINARY_COEFFICIENTS["Female"]}
    if "fhdm" not in patient and "family_history" in patient:
        history = patient["family_history"]
        if not isinstance(history, str) or history not in ("Yes", "No"):
            raise ValueError("family_history must be Yes or No")
        flags["fhdm"] = history == "Yes"
    for field, value in flags.items():
        if not isinstance(value, Real) or value not in (0, 1):
            raise ValueError(f"{field} must be a boolean or 0 or 1")
        flags[field] = bool(value)
    if sex == "Male" and (flags["gdm"] or flags["pcos"]):
        raise ValueError("gdm and pcos must be false for male sex")

    # Model inputs and predictors that also appear in interaction terms.
    scaled_age = age / 10
    scaled_bmi = _model_bmi(patient) / 10
    apsy = flags["apsy"]
    learn = flags["learn"]
    stat = flags["stat"]
    fhdm = flags["fhdm"]

    # The R model uses different centered transformations for each sex.
    if sex == "Female":
        age_1 = sqrt(scaled_age) - 2.123332023620606
        age_2 = scaled_age**3 - 91.644744873046875
        bmi_1 = scaled_bmi - 2.571253299713135
        bmi_2 = scaled_bmi**3 - 16.999439239501953
        fpg_1 = fpg**-1 - 0.208309367299080
        fpg_2 = log(fpg) * fpg**-1 - 0.326781362295151

        age_score = 3.765012950751728 * age_1 - 0.0056043343436614941 * age_2
        bmi_score = 2.4410935031672469 * bmi_1 - 0.042152633479909642 * bmi_2
        fpg_score = -2.1887891946337308 * fpg_1 - 69.960841982866029 * fpg_2
        townsend_score = 0.03580462976631265 * (townsend - 0.391116052865982)
        interactions = (
            -0.76835916427865225 * age_1 * apsy
            + 0.00051944556244134762 * age_2 * apsy
            - 0.79831281242975882 * age_1 * learn
            + 0.00030283275671618906 * age_2 * learn
            - 1.9033508839833257 * age_1 * stat
            + 0.0024397111406018711 * age_2 * stat
            + 0.48447476024049152 * age_1 * bmi_1
            - 0.0041572976682154057 * age_2 * bmi_1
            - 0.031939988307181345 * age_1 * bmi_2
            + 0.00011268821942042522 * age_2 * bmi_2
            + 2.244290304740435 * age_1 * fpg_1
            + 0.019934530853431255 * age_2 * fpg_1
            + 13.006838869978303 * age_1 * fpg_2
            - 0.071667718752930668 * age_2 * fpg_2
            - 0.30406273740345013 * age_1 * fhdm
            + 0.00045236396712023254 * age_2 * fhdm
        )
        baseline_survival = 0.990905702114105
    else:
        age_1 = log(scaled_age) - 1.496392488479614
        age_2 = scaled_age**3 - 89.048171997070313
        bmi_1 = scaled_bmi**2 - 6.817805767059326
        bmi_2 = scaled_bmi**3 - 17.801923751831055
        fpg_1 = fpg**-0.5 - 0.448028832674026
        fpg_2 = log(fpg) * fpg**-0.5 - 0.719442605972290

        age_score = 4.1149143302364717 * age_1 - 0.0047593576668505362 * age_2
        bmi_score = 0.81693615876442971 * bmi_1 - 0.12502377403433362 * bmi_2
        fpg_score = -54.841788128097107 * fpg_1 - 53.11207849848136 * fpg_2
        townsend_score = 0.025374175519894356 * (townsend - 0.515986680984497)
        interactions = (
            -0.95022243138231266 * age_1 * apsy
            + 0.00014729720771628743 * age_2 * apsy
            - 0.83583701630900453 * age_1 * learn
            + 0.00060129192649664091 * age_2 * learn
            - 1.814178691926946 * age_1 * stat
            + 0.0016393484911405418 * age_2 * stat
            + 0.37484820920783846 * age_1 * bmi_1
            - 0.0010774782221531713 * age_2 * bmi_1
            - 0.090983657956248742 * age_1 * bmi_2
            + 0.00019110487304583101 * age_2 * bmi_2
            + 21.011730121764334 * age_1 * fpg_1
            - 0.039004607922383527 * age_2 * fpg_1
            + 23.824460044746974 * age_1 * fpg_2
            - 0.041127719805895947 * age_2 * fpg_2
            - 0.67806477052916658 * age_1 * fhdm
            + 0.00062575882488594993 * age_2 * fhdm
        )
        baseline_survival = 0.985019445419312

    binary_score = sum(
        coefficient * flags[field]
        for field, coefficient in BINARY_COEFFICIENTS[sex].items()
    )
    score = (
        ETHNICITY_COEFFICIENTS[sex][ethnicity]
        + SMOKING_COEFFICIENTS[sex][smoking]
        + bmi_score
        + age_score
        + townsend_score
        + fpg_score
        + binary_score
        + interactions
    )
    return 1 - baseline_survival ** exp(score)


if __name__ == "__main__":
    # Dummy patient data shared with the Framingham model.
    import json
    from pathlib import Path

    sample_path = Path(__file__).resolve().parents[2] / "data" / "sample_patient.json"
    patient = json.loads(sample_path.read_text(encoding="utf-8"))[0]
    risk = qdiabetes_risk(patient)
    print(f"10-year diabetes risk: {risk * 100:.1f}%")
