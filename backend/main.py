
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from routers import risk

from data import (
    DATA_DIR,
    patient_index,
    get_data_files,
    get_patients,
    get_patient_data,
    available_tables,
    get_table_data
)

app = FastAPI(
    title="DiabetesCare API",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
        "https://cs6440-practicum-project-orpin.vercel.app"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)


@app.get("/")
def root():
    return {
        "application": "DiabetesCare",
        "status": "running"
    }


@app.get("/api/health")
def health():

    json_files = get_data_files()
    patients = patient_index()

    return {
        "status": "ok",
        "data_format": "FHIR JSON / GZIP",
        "directory_exists": DATA_DIR.exists(),
        "is_directory": DATA_DIR.is_dir(),
        "synthea_data_found": len(patients) > 0,
        "json_file_count": len(json_files),
        "compressed_file_count": len(
            list(DATA_DIR.glob("*.json.gz"))
        ),
        "patient_count": len(patients),
        "dataset_size_mb": round(
            sum(
                path.stat().st_size
                for path in json_files
            ) / (1024 * 1024), 2
        )
    }

@app.get("/api/patients")
def patients(
    offset: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=500)
):
    return get_patients(offset, limit)


@app.get("/api/patients/{patient_id}")
def patient_details(patient_id: str):
    data = get_patient_data(patient_id)

    if data is None:
        raise HTTPException(
            status_code=404,
            detail="Patient not found"
        )

    return data


@app.get("/api/tables")
def tables():
    return {
        "tables": available_tables()
    }


@app.get("/api/tables/{table_name}")
def table_details(
    table_name: str,
    offset: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=500)
):
    return get_table_data(
        table_name,
        offset,
        limit
    )


app.include_router(risk.router)
