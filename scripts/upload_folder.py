#!/usr/bin/env python3
"""
SnapFind AI - Bulk Event Photo Uploader
---------------------------------------
Batch-uploads an entire folder of photographer photos to SnapFind AI backend.
Handles JWT authentication, folder scanning, category tagging, and batch chunking.

Usage:
    python scripts/upload_folder.py --folder /path/to/photos --event RP2027 --category Haldi
"""
import argparse
import glob
import os
import sys
import requests

BACKEND_URL = os.getenv("SNAPFIND_BACKEND_URL", "http://localhost:8080")
DEFAULT_EMAIL = os.getenv("SNAPFIND_ADMIN_EMAIL", "testadmin@snapfind.ai")
DEFAULT_PASSWORD = os.getenv("SNAPFIND_ADMIN_PASSWORD", "password123")


def get_jwt_token(email: str, password: str) -> str:
    print(f"🔑 Authenticating admin user ({email})...")
    resp = requests.post(
        f"{BACKEND_URL}/api/auth/login",
        json={"email": email, "password": password},
    )
    if resp.status_code != 200:
        print(f"❌ Login failed ({resp.status_code}): {resp.text}")
        sys.exit(1)
    token = resp.json().get("token")
    print("✅ Authentication successful!")
    return token


def get_event_id_by_slug(custom_url: str) -> str:
    print(f"🔍 Looking up event with slug '{custom_url}'...")
    resp = requests.get(f"{BACKEND_URL}/api/events/{custom_url}")
    if resp.status_code != 200:
        print(f"❌ Event lookup failed ({resp.status_code}): {resp.text}")
        sys.exit(1)
    event_id = resp.json().get("id")
    event_name = resp.json().get("name")
    print(f"✅ Found Event: '{event_name}' (ID: {event_id})")
    return event_id


def upload_batch(event_id: str, category: str, file_paths: list[str], token: str):
    headers = {"Authorization": f"Bearer {token}"}
    files = []

    file_objs = []
    try:
        for path in file_paths:
            f_obj = open(path, "rb")
            file_objs.append(f_obj)
            filename = os.path.basename(path)
            files.append(("files", (filename, f_obj, "image/jpeg")))

        url = f"{BACKEND_URL}/api/admin/events/{event_id}/photos?category={category}"
        resp = requests.post(url, headers=headers, files=files)
        if resp.status_code == 200:
            data = resp.json()
            print(f"  └─ Batch succeeded! {data.get('succeeded', 0)}/{data.get('totalFiles', 0)} photos ingested.")
        else:
            print(f"  └─ Batch error ({resp.status_code}): {resp.text}")
    finally:
        for f_obj in file_objs:
            f_obj.close()


def main():
    parser = argparse.ArgumentParser(description="Bulk upload photographer photos to SnapFind AI")
    parser.add_argument("--folder", required=True, help="Path to directory containing photo files")
    parser.add_argument("--event", default="RP2027", help="Custom URL slug of the event (e.g. RP2027)")
    parser.add_argument("--category", default="Haldi", help="Event category (Haldi, Mehendi, Reception, etc.)")
    parser.add_argument("--email", default=DEFAULT_EMAIL, help="Admin email")
    parser.add_argument("--password", default=DEFAULT_PASSWORD, help="Admin password")
    parser.add_argument("--batch-size", type=int, default=20, help="Number of files per HTTP batch request")

    args = parser.parse_args()

    if not os.path.isdir(args.folder):
        print(f"❌ Folder '{args.folder}' does not exist or is not a directory.")
        sys.exit(1)

    extensions = ["*.jpg", "*.jpeg", "*.png", "*.JPG", "*.JPEG", "*.PNG"]
    all_photos = []
    for ext in extensions:
        all_photos.extend(glob.glob(os.path.join(args.folder, ext)))
        all_photos.extend(glob.glob(os.path.join(args.folder, "**", ext), recursive=True))

    all_photos = sorted(list(set(all_photos)))
    if not all_photos:
        print(f"⚠️ No image files (.jpg, .png, .jpeg) found in '{args.folder}'.")
        sys.exit(0)

    print(f"📸 Found {len(all_photos)} photos to upload from '{args.folder}'")

    token = get_jwt_token(args.email, args.password)
    event_id = get_event_id_by_slug(args.event)

    batch_size = args.batch_size
    chunks = [all_photos[i : i + batch_size] for i in range(0, len(all_photos), batch_size)]

    print(f"\n🚀 Starting batch upload of {len(all_photos)} photos in {len(chunks)} chunk(s)...")
    for idx, chunk in enumerate(chunks, 1):
        print(f"▶ Uploading chunk {idx}/{len(chunks)} ({len(chunk)} files)...")
        upload_batch(event_id, args.category, chunk, token)

    print("\n🎉 Bulk upload complete! Background AI worker is indexing face embeddings into PostgreSQL + FAISS.")


if __name__ == "__main__":
    main()
