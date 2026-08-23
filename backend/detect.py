"""Roboflow-backed civic issue detection route."""
import os

from dotenv import load_dotenv
from fastapi import APIRouter, File, Form, UploadFile
from inference_sdk import InferenceHTTPClient

load_dotenv()
API_KEY = os.getenv("ROBOFLOW_API_KEY")

router = APIRouter()

client = InferenceHTTPClient(
    api_url="https://serverless.roboflow.com",
    api_key=API_KEY,
)

TEMP_DIR = os.path.join(os.path.dirname(__file__), "uploads")
os.makedirs(TEMP_DIR, exist_ok=True)


@router.post("/api/detect")
async def detect_civic_issue(
    image: UploadFile = File(...),
    latitude: float = Form(...),
    longitude: float = Form(...),
):
    temp_file_path = os.path.join(TEMP_DIR, f"temp_{image.filename}")
    with open(temp_file_path, "wb") as buffer:
        buffer.write(await image.read())

    try:
        result = client.run_workflow(
            workspace_name="ayush-kumar-iiitk",
            workflow_id="civic-issue-geo-tagging-and-webhook-1787499275264",
            images={"image": temp_file_path},
            parameters={
                "latitude": latitude,
                "longitude": longitude,
            },
            use_cache=False,
        )
        return {"success": True, "data": result[0]}

    except Exception as e:
        return {"success": False, "error": str(e)}

    finally:
        if os.path.exists(temp_file_path):
            os.remove(temp_file_path)
