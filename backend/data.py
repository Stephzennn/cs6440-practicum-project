
from pathlib import Path
from functools import lru_cache
import json
import gzip
import logging

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data" / "synthea"

logger = logging.getLogger(__name__)


def get_data_files():
    """Return compressed and uncompressed FHIR files."""
    return sorted(
        list(DATA_DIR.glob("*.json")) +
        list(DATA_DIR.glob("*.json.gz"))
    )


def load_json_file(path):
    """Load standard or gzip-compressed JSON."""

    if path.suffix == ".gz":
        with gzip.open(path, "rt", encoding="utf-8") as file:
            return json.load(file)

    with path.open("r", encoding="utf-8") as file:
        return json.load(file)


def extract_resources(data):

    if isinstance(data, list):
        return data

    if data.get("resourceType") == "Bundle":
        return [
            entry["resource"]
            for entry in data.get("entry", [])
            if "resource" in entry
        ]

    if data.get("resourceType"):
        return [data]

    return []


@lru_cache(maxsize=1)
def patient_index():

    patients = {}

    for path in get_data_files():

        try:
            data = load_json_file(path)
            resources = extract_resources(data)

            for resource in resources:

                if resource.get("resourceType") == "Patient":

                    patient_id = resource.get("id")

                    if patient_id:
                        patients[patient_id] = {
                            "patient": resource,
                            "path": path
                        }

        except (OSError, ValueError, TypeError,
                AttributeError, EOFError) as error:

            logger.warning(
                "Unable to read %s: %s",
                path.name,
                error
            )

    return patients


def get_patients(offset=0, limit=50):

    index = patient_index()

    patients = [
        item["patient"]
        for item in index.values()
    ]

    return {
        "total": len(patients),
        "offset": offset,
        "limit": limit,
        "patients": patients[offset:offset + limit]
    }


def get_patient_data(patient_id):

    index = patient_index()

    if patient_id not in index:
        return None

    path = index[patient_id]["path"]

    return load_json_file(path)


def available_tables():

    resource_types = set()

    for item in patient_index().values():

        data = load_json_file(item["path"])

        for resource in extract_resources(data):

            resource_type = resource.get("resourceType")

            if resource_type:
                resource_types.add(resource_type)

    return sorted(resource_types)


def get_table_data(table_name, offset=0, limit=50):

    records = []
    seen = set()

    for item in patient_index().values():

        data = load_json_file(item["path"])

        for resource in extract_resources(data):

            if resource.get("resourceType") != table_name:
                continue

            resource_id = resource.get("id")

            if resource_id and resource_id in seen:
                continue

            if resource_id:
                seen.add(resource_id)

            records.append(resource)

    return {
        "table": table_name,
        "total": len(records),
        "offset": offset,
        "limit": limit,
        "records": records[offset:offset + limit]
    }
