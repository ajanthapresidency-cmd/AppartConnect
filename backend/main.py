from fastapi import FastAPI, Depends, HTTPException, status, Header, File, UploadFile, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session
from sqlalchemy import func as sqlfunc
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime, timedelta
import random
import string
import uuid
import os
import shutil

from . import models, database, services
from .migrate import run_migrations

# Run incremental migrations first (adds new columns to existing DB)
run_migrations()
# Then ensure any brand-new tables are created
models.Base.metadata.create_all(bind=database.engine)

# Create uploads directory if it doesn't exist
os.makedirs("backend/uploads", exist_ok=True)
os.makedirs("backend/uploads/documents", exist_ok=True)

app = FastAPI(title="Apartment Management System — myGate Edition")

app.mount("/uploads", StaticFiles(directory="backend/uploads"), name="uploads")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000", "http://127.0.0.1:5173", "http://localhost:5174", "http://127.0.0.1:5174"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

import traceback
@app.middleware("http")
async def catch_exceptions_middleware(request, call_next):
    try:
        return await call_next(request)
    except Exception as e:
        print("EXCEPTION OCCURRED IN BACKEND:")
        traceback.print_exc()
        raise e

# ─── DB Dependency ─────────────────────────────────────────────────────────────

def get_db():
    db = database.SessionLocal()
    try:
        yield db
    finally:
        db.close()

# ─── Simple JWT-like token (stateful via DB session) ──────────────────────────

def generate_token():
    return ''.join(random.choices(string.ascii_letters + string.digits, k=64))

def generate_otp():
    return str(random.randint(100000, 999999))

# Token store (in-memory for simplicity; can be moved to DB/Redis)
_token_store: dict = {}  # token -> user_id

def get_current_user(authorization: Optional[str] = Header(None), db: Session = Depends(get_db)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Not authenticated")
    token = authorization.split(" ", 1)[1]
    user_id = _token_store.get(token)
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user

def require_roles(*roles):
    def checker(current_user: models.User = Depends(get_current_user)):
        user_roles = [r.strip() for r in current_user.role.split(",")] if current_user.role else []
        if not any(r in roles for r in user_roles):
            raise HTTPException(status_code=403, detail="Insufficient permissions")
        return current_user
    return checker

# ─── Root ─────────────────────────────────────────────────────────────────────

@app.get("/")
def read_root():
    return {"message": "Apartment Management API v2"}

@app.get("/health")
def health_check():
    return {"status": "ok"}

# ─── System Setup ─────────────────────────────────────────────────────────────

class SetupSchema(BaseModel):
    admin_name: str
    admin_phone: str
    admin_email: Optional[str] = None
    community_name: str
    community_address: Optional[str] = None
    city: Optional[str] = None

@app.get("/system/status")
def get_system_status(db: Session = Depends(get_db)):
    community = db.query(models.CommunitySettings).first()
    return {
        "initialized": community is not None,
        "community_name": community.name if community else None,
        "community_address": community.address if community else None,
    }

@app.post("/system/setup")
def setup_system(setup: SetupSchema, db: Session = Depends(get_db)):
    if db.query(models.CommunitySettings).first():
        raise HTTPException(status_code=400, detail="System already initialized")

    community = models.CommunitySettings(
        name=setup.community_name,
        address=setup.community_address,
        city=setup.city,
    )
    db.add(community)

    admin = models.User(
        full_name=setup.admin_name,
        email=setup.admin_email,
        phone_number=setup.admin_phone,
        role=models.UserRole.SUPER_ADMIN,
        is_active=True,
    )
    db.add(admin)

    # Seed amenities
    amenities = [
        models.Amenity(name=models.AmenityType.POOL, capacity=20, open_time="06:00", close_time="21:00"),
        models.Amenity(name=models.AmenityType.GYM, capacity=15, open_time="05:00", close_time="23:00"),
        models.Amenity(name=models.AmenityType.TENNIS, capacity=4, open_time="06:00", close_time="22:00"),
        models.Amenity(name=models.AmenityType.CLUBHOUSE, capacity=50, open_time="08:00", close_time="22:00"),
        models.Amenity(name=models.AmenityType.BADMINTON, capacity=8, open_time="06:00", close_time="22:00"),
        models.Amenity(name=models.AmenityType.PARTY_HALL, capacity=100, open_time="08:00", close_time="23:00", hourly_rate=500),
    ]
    db.add_all(amenities)

    # Seed default water sources
    sources = [
        models.WaterSupplySource(name="Tanker Supply", source_type=models.WaterSourceType.TANKER),
        models.WaterSupplySource(name="Municipal Water", source_type=models.WaterSourceType.MUNICIPAL),
    ]
    db.add_all(sources)

    db.commit()
    return {"message": "System setup complete"}

@app.get("/system/settings")
def get_settings(db: Session = Depends(get_db)):
    community = db.query(models.CommunitySettings).first()
    if not community:
        raise HTTPException(status_code=404, detail="Not initialized")
    return community

@app.put("/system/settings")
def update_settings(
    data: dict,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_roles(models.UserRole.SUPER_ADMIN, models.UserRole.ADMIN))
):
    community = db.query(models.CommunitySettings).first()
    for k, v in data.items():
        if hasattr(community, k):
            setattr(community, k, v)
    db.commit()
    return community


# ─── Documents Management ─────────────────────────────────────────────────────

@app.get("/documents")
def list_documents(db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    docs = db.query(models.Document).order_by(models.Document.uploaded_at.desc()).all()
    return [{
        "id": d.id,
        "title": d.title,
        "category": d.category,
        "file_name": d.file_name,
        "file_path": d.file_path,
        "file_size": d.file_size,
        "uploaded_at": d.uploaded_at,
        "uploaded_by": d.uploaded_by.full_name if d.uploaded_by else "System"
    } for d in docs]

@app.post("/documents/upload")
def upload_document(
    title: str = Form(...),
    category: str = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_roles(models.UserRole.SUPER_ADMIN, models.UserRole.ADMIN, models.UserRole.TREASURER))
):
    upload_dir = "backend/uploads/documents"
    os.makedirs(upload_dir, exist_ok=True)
    
    file_id = str(uuid.uuid4())
    ext = os.path.splitext(file.filename)[1]
    safe_filename = f"{file_id}{ext}"
    file_path = f"{upload_dir}/{safe_filename}"
    
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
        
    size_in_bytes = os.path.getsize(file_path)
    if size_in_bytes < 1024 * 1024:
        formatted_size = f"{size_in_bytes / 1024:.1f} KB"
    else:
        formatted_size = f"{size_in_bytes / (1024 * 1024):.1f} MB"
        
    db_doc = models.Document(
        id=file_id,
        title=title,
        category=category,
        file_name=file.filename,
        file_path=f"uploads/documents/{safe_filename}",
        file_size=formatted_size,
        uploaded_by_id=current_user.id
    )
    db.add(db_doc)
    db.commit()
    db.refresh(db_doc)
    return {"message": "Upload successful", "document": db_doc}

@app.delete("/documents/{doc_id}")
def delete_document(
    doc_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_roles(models.UserRole.SUPER_ADMIN, models.UserRole.ADMIN))
):
    doc = db.query(models.Document).filter(models.Document.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
        
    physical_path = f"backend/{doc.file_path}"
    if os.path.exists(physical_path):
        try:
            os.remove(physical_path)
        except Exception:
            pass
        
    db.delete(doc)
    db.commit()
    return {"message": "Document deleted successfully"}


# ─── AUTH ─────────────────────────────────────────────────────────────────────

class OTPRequest(BaseModel):
    phone_number: str

class OTPVerify(BaseModel):
    phone_number: str
    otp_code: str

@app.post("/auth/request-otp")
def request_otp(body: OTPRequest, db: Session = Depends(get_db)):
    identifier = body.phone_number.strip()
    otp = generate_otp()

    # Find user (allows email or phone log in)
    user = db.query(models.User).filter(
        (models.User.phone_number == identifier) | (models.User.email == identifier)
    ).first()
    
    # Get settings for OTP channel
    community = db.query(models.CommunitySettings).first()
    otp_channel = community.otp_channel if (community and hasattr(community, "otp_channel")) else "SMS"
    
    phone = user.phone_number if user else identifier

    # Store OTP session
    session = models.OTPSession(
        phone_number=phone,
        otp_code=otp,
        expires_at=datetime.utcnow() + timedelta(minutes=10),
    )
    db.add(session)
    db.commit()

    # Determine destination message
    destination = phone
    if otp_channel == "EMAIL" and user and user.email:
        destination = user.email
    elif otp_channel == "WHATSAPP":
        destination = f"WhatsApp (+{phone})"
    elif otp_channel == "WHATSAPP_AND_EMAIL":
        email_dest = user.email if (user and user.email) else "No Email Registered"
        destination = f"WhatsApp (+{phone}) & Email ({email_dest})"
        
    return {
        "message": f"OTP sent via {otp_channel} to {destination}",
        "otp_preview": otp,
        "otp_channel": otp_channel,
        "destination": destination,
        "user_exists": user is not None,
        "user_name": user.full_name if user else None,
    }

@app.post("/auth/verify-otp")
def verify_otp(body: OTPVerify, db: Session = Depends(get_db)):
    phone = body.phone_number.strip()
    user = db.query(models.User).filter(
        (models.User.phone_number == phone) | (models.User.email == phone)
    ).first()
    resolved_phone = user.phone_number if user else phone

    session = (
        db.query(models.OTPSession)
        .filter(
            models.OTPSession.phone_number == resolved_phone,
            models.OTPSession.otp_code == body.otp_code,
            models.OTPSession.is_used == False,
        )
        .order_by(models.OTPSession.created_at.desc())
        .first()
    )
    if not session:
        raise HTTPException(status_code=400, detail="Invalid OTP")
    if session.expires_at and datetime.utcnow() > session.expires_at:
        raise HTTPException(status_code=400, detail="OTP expired")

    session.is_used = True
    db.commit()

    if not user:
        raise HTTPException(status_code=404, detail="No account found. Contact admin.")

    token = generate_token()
    _token_store[token] = user.id

    # Get flat info
    flat = (
        db.query(models.Flat)
        .filter((models.Flat.owner_id == user.id) | (models.Flat.tenant_id == user.id))
        .first()
    )

    return {
        "token": token,
        "user": {
            "id": user.id,
            "full_name": user.full_name,
            "email": user.email,
            "phone_number": user.phone_number,
            "role": user.role,
            "avatar_url": user.avatar_url,
        },
        "flat": {
            "id": flat.id,
            "flat_number": flat.flat_number,
            "block_name": flat.block.name if flat and flat.block else None,
        } if flat else None,
    }

@app.get("/auth/me")
def get_me(current_user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    flat = (
        db.query(models.Flat)
        .filter((models.Flat.owner_id == current_user.id) | (models.Flat.tenant_id == current_user.id))
        .first()
    )
    return {
        "id": current_user.id,
        "full_name": current_user.full_name,
        "email": current_user.email,
        "phone_number": current_user.phone_number,
        "role": current_user.role,
        "avatar_url": current_user.avatar_url,
        "flat": {
            "id": flat.id,
            "flat_number": flat.flat_number,
            "block_name": flat.block.name if flat and flat.block else None,
        } if flat else None,
    }

@app.post("/auth/logout")
def logout(authorization: Optional[str] = Header(None)):
    if authorization and authorization.startswith("Bearer "):
        token = authorization.split(" ", 1)[1]
        _token_store.pop(token, None)
    return {"message": "Logged out"}

# ─── USERS ────────────────────────────────────────────────────────────────────

class UserCreate(BaseModel):
    full_name: str
    phone_number: Optional[str] = None
    email: Optional[str] = None
    role: Optional[str] = "OWNER"
    alt_phone: Optional[str] = None
    alt_email: Optional[str] = None

@app.get("/users")
def get_users(role: Optional[str] = None, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    query = db.query(models.User)
    if role:
        query = query.filter(models.User.role.like(f"%{role}%"))
    users = query.all()
    return [{"id": u.id, "full_name": u.full_name, "email": u.email, "phone_number": u.phone_number, "role": u.role, "is_active": u.is_active} for u in users]

@app.post("/users")
def create_user(data: UserCreate, db: Session = Depends(get_db),
                current_user: models.User = Depends(require_roles(
                    models.UserRole.SUPER_ADMIN, models.UserRole.ADMIN))):
    user = models.User(
        full_name=data.full_name,
        phone_number=data.phone_number,
        email=data.email,
        role=data.role,
        alt_phone=data.alt_phone,
        alt_email=data.alt_email,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user

@app.put("/users/{user_id}")
def update_user(user_id: str, data: UserCreate, db: Session = Depends(get_db),
                current_user: models.User = Depends(require_roles(models.UserRole.SUPER_ADMIN, models.UserRole.ADMIN))):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    for k, v in data.dict(exclude_unset=True).items():
        setattr(user, k, v)
    db.commit()
    return {"message": "Updated"}

@app.delete("/users/{user_id}")
def delete_user(user_id: str, db: Session = Depends(get_db),
                current_user: models.User = Depends(require_roles(models.UserRole.SUPER_ADMIN, models.UserRole.ADMIN))):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Not found")
    db.delete(user)
    db.commit()
    return {"message": "Deleted"}

# ─── BLOCKS & FLATS ───────────────────────────────────────────────────────────

class BlockCreate(BaseModel):
    name: str

@app.get("/blocks")
def get_blocks(db: Session = Depends(get_db)):
    return db.query(models.Block).all()

@app.post("/blocks")
def create_block(block: BlockCreate, db: Session = Depends(get_db)):
    db_block = models.Block(name=block.name)
    db.add(db_block)
    db.commit()
    db.refresh(db_block)
    return db_block

class FlatBulkCreate(BaseModel):
    block_id: str
    floors: int
    flats_per_floor: int
    suffix: Optional[str] = ""

class FlatListCreate(BaseModel):
    block_id: str
    flat_names: List[str]

@app.post("/flats/list")
def create_flats_list(data: FlatListCreate, db: Session = Depends(get_db)):
    db.query(models.Flat).filter(models.Flat.block_id == data.block_id).delete()
    flats = [models.Flat(block_id=data.block_id, flat_number=name) for name in data.flat_names]
    db.add_all(flats)
    db.commit()
    return {"message": f"Created {len(flats)} flats"}

@app.post("/flats/bulk")
def create_flats_bulk(data: FlatBulkCreate, db: Session = Depends(get_db)):
    db.query(models.Flat).filter(models.Flat.block_id == data.block_id).delete()
    flats = []
    suffix = data.suffix or ""
    for floor in range(1, data.floors + 1):
        for unit in range(1, data.flats_per_floor + 1):
            flat_number = f"{floor}{unit:02d}{suffix}"
            flats.append(models.Flat(block_id=data.block_id, flat_number=flat_number, floor_number=floor))
    db.add_all(flats)
    db.commit()
    return {"message": f"Created {len(flats)} flats"}

@app.get("/flats/details")
def get_flats_details(db: Session = Depends(get_db)):
    results = db.query(models.Flat).join(models.Block).all()
    response = []
    for flat in results:
        owner_data = None
        if flat.owner:
            owner_data = {"full_name": flat.owner.full_name, "email": flat.owner.email,
                          "phone_number": flat.owner.phone_number, "alt_phone": flat.owner.alt_phone,
                          "alt_email": flat.owner.alt_email}
        tenant_data = None
        if flat.tenant:
            tenant_data = {"full_name": flat.tenant.full_name, "email": flat.tenant.email,
                           "phone_number": flat.tenant.phone_number}
        response.append({
            "id": flat.id, "flat_number": flat.flat_number, "block_name": flat.block.name,
            "area_sqft": flat.area_sqft, "floor_number": flat.floor_number,
            "parking_slot": flat.parking_slot, "is_occupied": flat.is_occupied,
            "owner": owner_data, "tenant": tenant_data,
        })
    return response

class OwnerUpdate(BaseModel):
    full_name: str
    email: Optional[str] = None
    phone_number: Optional[str] = None
    alt_phone: Optional[str] = None
    alt_email: Optional[str] = None

class TenantUpdate(BaseModel):
    full_name: str
    email: Optional[str] = None
    phone_number: Optional[str] = None

class FlatUpdate(BaseModel):
    flat_number: Optional[str] = None
    area_sqft: Optional[float] = None
    parking_slot: Optional[str] = None
    is_occupied: Optional[bool] = None
    owner: Optional[OwnerUpdate] = None
    tenant: Optional[TenantUpdate] = None

@app.put("/flats/{flat_id}")
def update_flat_details(flat_id: str, data: FlatUpdate, db: Session = Depends(get_db)):
    print("Received flat update payload:", data.dict())
    flat = db.query(models.Flat).filter(models.Flat.id == flat_id).first()
    if not flat:
        raise HTTPException(status_code=404, detail="Flat not found")

    if data.flat_number:
        flat.flat_number = data.flat_number
    if data.area_sqft is not None:
        flat.area_sqft = data.area_sqft
    if data.parking_slot is not None:
        flat.parking_slot = data.parking_slot
    if data.is_occupied is not None:
        flat.is_occupied = data.is_occupied

    if data.owner:
        owner_data = data.owner
        owner_dict = owner_data.dict()
        for k in ["email", "phone_number", "alt_phone", "alt_email"]:
            if owner_dict.get(k) == "":
                owner_dict[k] = None

        existing_owner = None
        if owner_dict.get("email"):
            existing_owner = db.query(models.User).filter(models.User.email == owner_dict["email"]).first()
        if not existing_owner and owner_dict.get("phone_number"):
            existing_owner = db.query(models.User).filter(models.User.phone_number == owner_dict["phone_number"]).first()

        if existing_owner:
            flat.owner_id = existing_owner.id
            for k, v in owner_dict.items():
                if v is not None or k in ["email", "phone_number"]:
                    setattr(existing_owner, k, v)
        else:
            if flat.owner_id:
                owner = db.query(models.User).filter(models.User.id == flat.owner_id).first()
                for k, v in owner_dict.items():
                    setattr(owner, k, v)
            else:
                new_owner = models.User(**owner_dict, role=models.UserRole.OWNER)
                db.add(new_owner)
                db.flush()
                flat.owner_id = new_owner.id

    if data.tenant:
        tenant_data = data.tenant
        if tenant_data.full_name.upper() in ["NA", "N/A", "NONE", "NULL", "VACANT", ""]:
            flat.tenant_id = None
        else:
            tenant_dict = tenant_data.dict()
            for k in ["email", "phone_number"]:
                if tenant_dict.get(k) == "":
                    tenant_dict[k] = None

            existing_tenant = None
            if tenant_dict.get("email"):
                existing_tenant = db.query(models.User).filter(models.User.email == tenant_dict["email"]).first()
            if not existing_tenant and tenant_dict.get("phone_number"):
                existing_tenant = db.query(models.User).filter(models.User.phone_number == tenant_dict["phone_number"]).first()

            if existing_tenant:
                flat.tenant_id = existing_tenant.id
                for k, v in tenant_dict.items():
                    if v is not None or k in ["email", "phone_number"]:
                        setattr(existing_tenant, k, v)
            else:
                if flat.tenant_id:
                    tenant = db.query(models.User).filter(models.User.id == flat.tenant_id).first()
                    for k, v in tenant_dict.items():
                        setattr(tenant, k, v)
                else:
                    new_tenant = models.User(**tenant_dict, role=models.UserRole.TENANT)
                    db.add(new_tenant)
                    db.flush()
                    flat.tenant_id = new_tenant.id

    db.commit()
    return {"message": "Flat details updated"}

# ─── MAINTENANCE TICKETS ──────────────────────────────────────────────────────

def get_ticket_number(db: Session):
    count = db.query(models.MaintenanceTicket).count()
    return f"TKT-{(count + 1):04d}"

class TicketCreate(BaseModel):
    flat_id: Optional[str] = None
    category: str
    title: str
    description: Optional[str] = None
    location: Optional[str] = None
    priority: Optional[str] = "Medium"
    preferred_date: Optional[str] = None
    preferred_time_slot: Optional[str] = None
    photo_url: Optional[str] = None

class TicketUpdate(BaseModel):
    status: Optional[str] = None
    assigned_to: Optional[str] = None
    progress: Optional[int] = None
    notes: Optional[str] = None
    resolution_notes: Optional[str] = None

@app.get("/tickets")
def get_tickets(status: Optional[str] = None, category: Optional[str] = None,
                flat_id: Optional[str] = None, db: Session = Depends(get_db),
                current_user: models.User = Depends(get_current_user)):
    query = db.query(models.MaintenanceTicket)

    # Role filtering
    user_roles = [r.strip() for r in current_user.role.split(",")] if current_user.role else []
    if any(r in [models.UserRole.OWNER, models.UserRole.TENANT] for r in user_roles):
        flat = db.query(models.Flat).filter(
            (models.Flat.owner_id == current_user.id) | (models.Flat.tenant_id == current_user.id)
        ).first()
        if flat:
            query = query.filter(models.MaintenanceTicket.flat_id == flat.id)
    elif "TECHNICIAN" in user_roles:
        query = query.filter(models.MaintenanceTicket.assigned_to == current_user.id)

    if status:
        query = query.filter(models.MaintenanceTicket.status == status)
    if category:
        query = query.filter(models.MaintenanceTicket.category == category)
    if flat_id:
        query = query.filter(models.MaintenanceTicket.flat_id == flat_id)

    tickets = query.order_by(models.MaintenanceTicket.created_at.desc()).all()
    result = []
    for t in tickets:
        flat = db.query(models.Flat).filter(models.Flat.id == t.flat_id).first() if t.flat_id else None
        block_name = flat.block.name if flat and flat.block else None
        result.append({
            "id": t.id, "ticket_number": t.ticket_number, "category": t.category,
            "title": t.title, "description": t.description, "location": t.location,
            "priority": t.priority, "status": t.status, "progress": t.progress,
            "preferred_date": t.preferred_date, "preferred_time_slot": t.preferred_time_slot,
            "photo_url": t.photo_url, "notes": t.notes, "resolution_notes": t.resolution_notes,
            "created_at": str(t.created_at), "updated_at": str(t.updated_at),
            "flat_number": flat.flat_number if flat else None, "block_name": block_name,
            "raised_by": {"id": t.raised_by_user.id, "full_name": t.raised_by_user.full_name} if t.raised_by_user else None,
            "assigned_to": {"id": t.assigned_tech.id, "full_name": t.assigned_tech.full_name} if t.assigned_tech else None,
        })
    return result

@app.post("/tickets")
def create_ticket(data: TicketCreate, db: Session = Depends(get_db),
                  current_user: models.User = Depends(get_current_user)):
    flat_id = data.flat_id
    if not flat_id:
        flat = db.query(models.Flat).filter(
            (models.Flat.owner_id == current_user.id) | (models.Flat.tenant_id == current_user.id)
        ).first()
        if flat:
            flat_id = flat.id

    settings = db.query(models.CommunitySettings).first()
    if settings and not settings.enable_tickets:
        raise HTTPException(status_code=403, detail="Helpdesk ticket submission is currently disabled by the administration.")

    ticket = models.MaintenanceTicket(
        ticket_number=get_ticket_number(db),
        flat_id=flat_id,
        raised_by=current_user.id,
        category=data.category,
        title=data.title,
        description=data.description,
        location=data.location,
        priority=data.priority,
        preferred_date=data.preferred_date,
        preferred_time_slot=data.preferred_time_slot,
        photo_url=data.photo_url,
    )
    db.add(ticket)
    db.commit()
    db.refresh(ticket)
    return {"id": ticket.id, "ticket_number": ticket.ticket_number, "message": "Ticket created"}

@app.put("/tickets/{ticket_id}")
def update_ticket(ticket_id: str, data: TicketUpdate, db: Session = Depends(get_db),
                  current_user: models.User = Depends(get_current_user)):
    ticket = db.query(models.MaintenanceTicket).filter(models.MaintenanceTicket.id == ticket_id).first()
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    if data.status:
        ticket.status = data.status
        if data.status == "Resolved":
            ticket.resolved_at = datetime.utcnow()
            ticket.progress = 100
    if data.assigned_to:
        ticket.assigned_to = data.assigned_to
        if ticket.status == models.TicketStatus.OPEN:
            ticket.status = models.TicketStatus.ASSIGNED
    if data.progress is not None:
        ticket.progress = data.progress
    if data.notes:
        ticket.notes = data.notes
    if data.resolution_notes:
        ticket.resolution_notes = data.resolution_notes
    db.commit()
    return {"message": "Ticket updated"}

@app.post("/tickets/{ticket_id}/escalate")
def escalate_ticket(ticket_id: str, db: Session = Depends(get_db),
                    current_user: models.User = Depends(get_current_user)):
    ticket = db.query(models.MaintenanceTicket).filter(models.MaintenanceTicket.id == ticket_id).first()
    if not ticket:
        raise HTTPException(status_code=404, detail="Not found")
    ticket.status = models.TicketStatus.ESCALATED
    ticket.priority = models.TicketPriority.URGENT
    db.commit()
    return {"message": "Ticket escalated"}

# ─── VISITORS ─────────────────────────────────────────────────────────────────

class VisitorCreate(BaseModel):
    visitor_name: str
    visitor_phone: Optional[str] = None
    visitor_vehicle: Optional[str] = None
    purpose: Optional[str] = None
    expected_arrival: Optional[str] = None
    is_pre_approved: Optional[bool] = False

class VisitorAction(BaseModel):
    action: str  # "approve" | "deny" | "reschedule"
    reschedule_time: Optional[str] = None

@app.get("/visitors")
def get_visitors(status: Optional[str] = None, db: Session = Depends(get_db),
                 current_user: models.User = Depends(get_current_user)):
    query = db.query(models.Visitor)

    user_roles = [r.strip() for r in current_user.role.split(",")] if current_user.role else []
    if any(r in [models.UserRole.OWNER, models.UserRole.TENANT] for r in user_roles):
        flat = db.query(models.Flat).filter(
            (models.Flat.owner_id == current_user.id) | (models.Flat.tenant_id == current_user.id)
        ).first()
        if flat:
            query = query.filter(models.Visitor.flat_id == flat.id)

    if status:
        query = query.filter(models.Visitor.status == status)

    visitors = query.order_by(models.Visitor.created_at.desc()).all()
    result = []
    for v in visitors:
        flat = db.query(models.Flat).filter(models.Flat.id == v.flat_id).first() if v.flat_id else None
        result.append({
            "id": v.id, "visitor_name": v.visitor_name, "visitor_phone": v.visitor_phone,
            "visitor_vehicle": v.visitor_vehicle, "purpose": v.purpose, "status": v.status,
            "is_pre_approved": v.is_pre_approved, "qr_token": v.qr_token, "otp_code": v.otp_code,
            "expected_arrival": str(v.expected_arrival) if v.expected_arrival else None,
            "created_at": str(v.created_at),
            "flat_number": flat.flat_number if flat else None,
            "block_name": flat.block.name if flat and flat.block else None,
        })
    return result

@app.post("/visitors")
def create_visitor(data: VisitorCreate, db: Session = Depends(get_db),
                   current_user: models.User = Depends(get_current_user)):
    flat = db.query(models.Flat).filter(
        (models.Flat.owner_id == current_user.id) | (models.Flat.tenant_id == current_user.id)
    ).first()
    if not flat:
        user_roles = [r.strip() for r in current_user.role.split(",")] if current_user.role else []
        if "SUPER_ADMIN" in user_roles or "ADMIN" in user_roles:
            flat = db.query(models.Flat).first()
    if not flat:
        raise HTTPException(status_code=400, detail="No flat associated with your account")

    settings = db.query(models.CommunitySettings).first()
    if settings and not settings.enable_visitors:
        raise HTTPException(status_code=403, detail="Visitor pass registration is currently disabled by the administration.")

    qr_token = str(uuid.uuid4())
    otp = generate_otp()
    expected = None
    if data.expected_arrival:
        try:
            expected = datetime.fromisoformat(data.expected_arrival)
        except Exception:
            pass

    visitor = models.Visitor(
        flat_id=flat.id,
        visitor_name=data.visitor_name,
        visitor_phone=data.visitor_phone,
        visitor_vehicle=data.visitor_vehicle,
        purpose=data.purpose,
        expected_arrival=expected,
        is_pre_approved=data.is_pre_approved,
        status=models.VisitorStatus.APPROVED if data.is_pre_approved else models.VisitorStatus.PENDING,
        qr_token=qr_token,
        otp_code=otp,
    )
    db.add(visitor)
    db.commit()
    db.refresh(visitor)
    return {"id": visitor.id, "qr_token": qr_token, "otp_code": otp, "message": "Visitor registered"}

@app.put("/visitors/{visitor_id}/action")
def visitor_action(visitor_id: str, data: VisitorAction, db: Session = Depends(get_db),
                   current_user: models.User = Depends(get_current_user)):
    visitor = db.query(models.Visitor).filter(models.Visitor.id == visitor_id).first()
    if not visitor:
        raise HTTPException(status_code=404, detail="Visitor not found")

    if data.action == "approve":
        visitor.status = models.VisitorStatus.APPROVED
        visitor.approved_by = current_user.id
    elif data.action == "deny":
        visitor.status = models.VisitorStatus.DENIED
    elif data.action == "reschedule":
        if data.reschedule_time:
            visitor.expected_arrival = datetime.fromisoformat(data.reschedule_time)
    db.commit()
    return {"message": f"Visitor {data.action}d"}

@app.post("/visitors/{visitor_id}/qr-pass")
def generate_qr_pass(visitor_id: str, db: Session = Depends(get_db),
                     current_user: models.User = Depends(get_current_user)):
    visitor = db.query(models.Visitor).filter(models.Visitor.id == visitor_id).first()
    if not visitor:
        raise HTTPException(status_code=404, detail="Not found")
    if not visitor.qr_token:
        visitor.qr_token = str(uuid.uuid4())
        visitor.otp_code = generate_otp()
        db.commit()
    return {"qr_token": visitor.qr_token, "otp_code": visitor.otp_code}

# ─── PAYMENTS ─────────────────────────────────────────────────────────────────

class PaymentCreate(BaseModel):
    flat_id: Optional[str] = None
    payment_type: str
    billing_month: str
    amount: float
    mode: Optional[str] = None
    transaction_id: Optional[str] = None
    notes: Optional[str] = None

@app.get("/payments/dues")
def get_dues(db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    flat = db.query(models.Flat).filter(
        (models.Flat.owner_id == current_user.id) | (models.Flat.tenant_id == current_user.id)
    ).first()
    if not flat:
        return []

    billing_month = datetime.utcnow().strftime("%Y-%m")

    # 1. First check if any generated payment records exist for this flat and month
    db_payments = db.query(models.Payment).filter(
        models.Payment.flat_id == flat.id,
        models.Payment.billing_month == billing_month
    ).all()

    if db_payments:
        result = []
        for p in db_payments:
            ptype = p.payment_type.value if hasattr(p.payment_type, 'value') else p.payment_type
            pstatus = p.status.value if hasattr(p.status, 'value') else p.status
            result.append({
                "type": ptype,
                "label": f"Monthly {ptype}" if ptype != 'Other' else (p.notes or "Other Fee"),
                "amount": p.amount,
                "billing_month": p.billing_month,
                "status": pstatus,
                "paid_at": str(p.paid_at) if p.paid_at else None,
            })
        return result

    # 2. Fallback to on-the-fly dynamic calculation
    settings = db.query(models.CommunitySettings).first()

    # Dynamic water calculation
    water_amount = 450.0  # Default fallback
    try:
        water_calc = services.calculate_water_bill(db, billing_month)
        if isinstance(water_calc, dict) and "error" not in water_calc and "bill_details" in water_calc:
            for detail in water_calc["bill_details"]:
                if str(detail["flat_id"]) == str(flat.id):
                    water_amount = round(float(detail["total_charge"]), 2)
                    break
    except Exception as e:
        print(f"Error calculating dynamic water bill: {e}")

    due_types = [
        {"type": "Maintenance", "amount": settings.maintenance_fee if settings else 2500, "label": "Monthly Maintenance"},
        {"type": "Water", "amount": water_amount, "label": "Water Charges"},
        {"type": "Parking", "amount": settings.parking_fee if settings else 500, "label": "Parking Fee"},
        {"type": "Clubhouse", "amount": settings.clubhouse_fee if settings else 200, "label": "Clubhouse Fee"},
    ]

    result = []
    for due in due_types:
        paid = db.query(models.Payment).filter(
            models.Payment.flat_id == flat.id,
            models.Payment.payment_type == due["type"],
            models.Payment.billing_month == billing_month,
            models.Payment.status == models.PaymentStatus.PAID,
        ).first()
        result.append({
            "type": due["type"], "label": due["label"],
            "amount": due["amount"], "billing_month": billing_month,
            "status": "Paid" if paid else "Pending",
            "paid_at": str(paid.paid_at) if paid else None,
        })
    return result

@app.post("/payments/pay")
def make_payment(data: PaymentCreate, db: Session = Depends(get_db),
                 current_user: models.User = Depends(get_current_user)):
    flat_id = data.flat_id
    if not flat_id:
        flat = db.query(models.Flat).filter(
            (models.Flat.owner_id == current_user.id) | (models.Flat.tenant_id == current_user.id)
        ).first()
        if flat:
            flat_id = flat.id

    # Check for existing pending bill record in database
    existing_pending = db.query(models.Payment).filter(
        models.Payment.flat_id == flat_id,
        models.Payment.payment_type == data.payment_type,
        models.Payment.billing_month == data.billing_month,
        models.Payment.status == models.PaymentStatus.PENDING
    ).first()

    if existing_pending:
        existing_pending.status = models.PaymentStatus.PAID
        existing_pending.mode = data.mode or "Online"
        existing_pending.transaction_id = data.transaction_id or f"TXN{uuid.uuid4().hex[:10].upper()}"
        existing_pending.paid_at = datetime.utcnow()
        if data.notes:
            existing_pending.notes = data.notes
        payment = existing_pending
    else:
        payment = models.Payment(
            flat_id=flat_id,
            payment_type=data.payment_type,
            billing_month=data.billing_month,
            amount=data.amount,
            status=models.PaymentStatus.PAID,
            mode=data.mode or "Online",
            transaction_id=data.transaction_id or f"TXN{uuid.uuid4().hex[:10].upper()}",
            paid_at=datetime.utcnow(),
            notes=data.notes,
        )
        db.add(payment)

    db.commit()
    db.refresh(payment)
    return {"id": payment.id, "transaction_id": payment.transaction_id, "message": "Payment recorded"}

@app.get("/payments/history")
def get_payment_history(db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    flat = db.query(models.Flat).filter(
        (models.Flat.owner_id == current_user.id) | (models.Flat.tenant_id == current_user.id)
    ).first()
    if not flat:
        return []

    payments = db.query(models.Payment).filter(
        models.Payment.flat_id == flat.id
    ).order_by(models.Payment.created_at.desc()).all()

    return [{
        "id": p.id, "payment_type": p.payment_type, "billing_month": p.billing_month,
        "amount": p.amount, "status": p.status, "mode": p.mode,
        "transaction_id": p.transaction_id, "paid_at": str(p.paid_at) if p.paid_at else None,
        "notes": p.notes,
    } for p in payments]

@app.get("/payments/all")
def get_all_payments(db: Session = Depends(get_db),
                     current_user: models.User = Depends(require_roles(models.UserRole.SUPER_ADMIN, models.UserRole.ADMIN, models.UserRole.TREASURER))):
    payments = db.query(models.Payment).order_by(models.Payment.created_at.desc()).limit(200).all()
    result = []
    for p in payments:
        flat = db.query(models.Flat).filter(models.Flat.id == p.flat_id).first()
        result.append({
            "id": p.id, "flat_number": flat.flat_number if flat else None,
            "block_name": flat.block.name if flat and flat.block else None,
            "payment_type": p.payment_type, "billing_month": p.billing_month,
            "amount": p.amount, "status": p.status, "mode": p.mode,
            "transaction_id": p.transaction_id, "paid_at": str(p.paid_at) if p.paid_at else None,
        })
    return result

# ─── AMENITIES ────────────────────────────────────────────────────────────────

class BookingCreate(BaseModel):
    amenity_id: str
    booking_date: str
    start_time: str
    end_time: str
    attendees: Optional[int] = 1
    notes: Optional[str] = None

class AmenityUpdate(BaseModel):
    status: models.AmenityStatus

@app.put("/amenities/{amenity_id}")
def update_amenity(
    amenity_id: str,
    body: AmenityUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_roles(models.UserRole.SUPER_ADMIN, models.UserRole.ADMIN))
):
    amenity = db.query(models.Amenity).filter(models.Amenity.id == amenity_id).first()
    if not amenity:
        raise HTTPException(status_code=404, detail="Amenity not found")
    amenity.status = body.status
    db.commit()
    db.refresh(amenity)
    return amenity

@app.get("/amenities")
def get_amenities(db: Session = Depends(get_db)):
    amenities = db.query(models.Amenity).all()
    today = datetime.utcnow().strftime("%Y-%m-%d")
    result = []
    for a in amenities:
        bookings_today = db.query(models.AmenityBooking).filter(
            models.AmenityBooking.amenity_id == a.id,
            models.AmenityBooking.booking_date == today,
            models.AmenityBooking.status == models.BookingStatus.CONFIRMED,
        ).count()
        availability = "Available"
        if a.status == models.AmenityStatus.MAINTENANCE:
            availability = "Maintenance"
        elif a.status == models.AmenityStatus.DISABLED:
            availability = "Disabled"
        elif bookings_today >= a.capacity:
            availability = "Full"
        elif bookings_today > a.capacity // 2:
            availability = "Busy"

        result.append({
            "id": a.id, "name": a.name, "description": a.description,
            "capacity": a.capacity, "hourly_rate": a.hourly_rate,
            "open_time": a.open_time, "close_time": a.close_time,
            "status": a.status, "availability": availability,
            "bookings_today": bookings_today,
        })
    return result

@app.post("/amenities/book")
def book_amenity(data: BookingCreate, db: Session = Depends(get_db),
                 current_user: models.User = Depends(get_current_user)):
    flat = db.query(models.Flat).filter(
        (models.Flat.owner_id == current_user.id) | (models.Flat.tenant_id == current_user.id)
    ).first()

    settings = db.query(models.CommunitySettings).first()
    if settings and not settings.enable_amenities:
        raise HTTPException(status_code=403, detail="Amenity booking is currently disabled by the administration.")

    amenity = db.query(models.Amenity).filter(models.Amenity.id == data.amenity_id).first()
    if not amenity:
        raise HTTPException(status_code=404, detail="Amenity not found")
    if amenity.status == models.AmenityStatus.DISABLED:
        raise HTTPException(status_code=403, detail="This facility is disabled and not available for booking.")
    if amenity.status == models.AmenityStatus.MAINTENANCE:
        raise HTTPException(status_code=403, detail="This facility is under maintenance and not available for booking.")

    booking = models.AmenityBooking(
        amenity_id=data.amenity_id,
        booked_by=current_user.id,
        flat_id=flat.id if flat else None,
        booking_date=data.booking_date,
        start_time=data.start_time,
        end_time=data.end_time,
        attendees=data.attendees,
        notes=data.notes,
    )
    db.add(booking)
    db.commit()
    db.refresh(booking)
    return {"id": booking.id, "message": "Booking confirmed"}

@app.get("/amenities/bookings/mine")
def get_my_bookings(db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    bookings = db.query(models.AmenityBooking).filter(
        models.AmenityBooking.booked_by == current_user.id
    ).order_by(models.AmenityBooking.booking_date.desc()).all()

    return [{
        "id": b.id,
        "amenity_name": b.amenity.name if b.amenity else None,
        "booking_date": b.booking_date, "start_time": b.start_time, "end_time": b.end_time,
        "attendees": b.attendees, "status": b.status, "notes": b.notes,
        "created_at": str(b.created_at),
    } for b in bookings]

@app.delete("/amenities/bookings/{booking_id}")
def cancel_booking(booking_id: str, db: Session = Depends(get_db),
                   current_user: models.User = Depends(get_current_user)):
    booking = db.query(models.AmenityBooking).filter(models.AmenityBooking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Not found")
    booking.status = models.BookingStatus.CANCELLED
    db.commit()
    return {"message": "Booking cancelled"}

# ─── NOTICES ─────────────────────────────────────────────────────────────────

@app.get("/notices")
def get_notices(db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    user_roles = [r.strip() for r in current_user.role.split(",")] if current_user.role else []
    allowed_audiences = {"ALL"}
    if "SUPER_ADMIN" in user_roles or "ADMIN" in user_roles:
        allowed_audiences.update(["ALL", "OWNERS", "TENANTS", "CORE_MEMBERS"])
    if "OWNER" in user_roles:
        allowed_audiences.add("OWNERS")
    if "TENANT" in user_roles:
        allowed_audiences.add("TENANTS")
    if "AUDITOR" in user_roles or "TREASURER" in user_roles:
        allowed_audiences.add("CORE_MEMBERS")

    notices = db.query(models.Notice).filter(
        models.Notice.is_active == True,
        models.Notice.target_audience.in_(list(allowed_audiences))
    ).order_by(models.Notice.is_pinned.desc(), models.Notice.created_at.desc()).all()

    return [{
        "id": n.id,
        "title": n.title,
        "content": n.content,
        "tag": n.tag,
        "target_audience": n.target_audience,
        "file_url": n.file_url,
        "file_name": n.file_name,
        "is_pinned": n.is_pinned,
        "created_at": str(n.created_at),
        "author_name": n.author.full_name if n.author else "Admin",
        "expires_at": str(n.expires_at) if n.expires_at else None,
    } for n in notices]

@app.post("/notices")
def create_notice(
    title: str = Form(...),
    content: str = Form(...),
    tag: str = Form("General"),
    is_pinned: bool = Form(False),
    target_audience: str = Form("ALL"),
    expires_at: Optional[str] = Form(None),
    file: Optional[UploadFile] = File(None),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_roles(
        models.UserRole.SUPER_ADMIN, models.UserRole.ADMIN))
):
    expires = None
    if expires_at and expires_at != "null" and expires_at != "":
        try:
            expires = datetime.fromisoformat(expires_at)
        except Exception:
            try:
                expires = datetime.strptime(expires_at, "%Y-%m-%d")
            except Exception:
                pass

    file_url = None
    file_name = None
    if file and file.filename:
        # Ensure name doesn't contain path traversal or collisions
        ext = os.path.splitext(file.filename)[1]
        unique_name = f"{uuid.uuid4()}{ext}"
        dest_path = os.path.join("backend/uploads", unique_name)
        with open(dest_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        file_url = f"/uploads/{unique_name}"
        file_name = file.filename

    notice = models.Notice(
        title=title,
        content=content,
        tag=tag,
        author_id=current_user.id,
        target_audience=target_audience,
        file_url=file_url,
        file_name=file_name,
        is_pinned=is_pinned,
        expires_at=expires,
    )
    db.add(notice)
    db.commit()
    return {"message": "Notice posted"}

@app.delete("/notices/{notice_id}")
def delete_notice(notice_id: str, db: Session = Depends(get_db),
                  current_user: models.User = Depends(require_roles(
                      models.UserRole.SUPER_ADMIN, models.UserRole.ADMIN))):
    notice = db.query(models.Notice).filter(models.Notice.id == notice_id).first()
    if not notice:
        raise HTTPException(status_code=404, detail="Not found")
    notice.is_active = False
    db.commit()
    return {"message": "Notice removed"}

# ─── EXPENSES ─────────────────────────────────────────────────────────────────

class ExpenseCreate(BaseModel):
    category: str
    description: str
    amount: float
    expense_date: str
    billing_month: str
    vendor: Optional[str] = None
    invoice_number: Optional[str] = None

@app.get("/expenses")
def get_expenses(billing_month: Optional[str] = None, db: Session = Depends(get_db),
                 current_user: models.User = Depends(get_current_user)):
    user_roles = [r.strip() for r in current_user.role.split(",")] if current_user.role else []
    allowed = [models.UserRole.SUPER_ADMIN, models.UserRole.ADMIN,
               models.UserRole.TREASURER, models.UserRole.AUDITOR,
               models.UserRole.OWNER]
    if not any(r in allowed for r in user_roles):
        raise HTTPException(status_code=403, detail="Not authorized")

    query = db.query(models.Expense)
    if billing_month:
        query = query.filter(models.Expense.billing_month == billing_month)
    expenses = query.order_by(models.Expense.expense_date.desc()).all()

    return [{
        "id": e.id, "category": e.category, "description": e.description,
        "amount": e.amount, "expense_date": e.expense_date, "billing_month": e.billing_month,
        "vendor": e.vendor, "invoice_number": e.invoice_number,
        "added_by": e.added_by_user.full_name if e.added_by_user else None,
        "approved": e.approved, "created_at": str(e.created_at),
    } for e in expenses]

@app.post("/expenses")
def create_expense(data: ExpenseCreate, db: Session = Depends(get_db),
                   current_user: models.User = Depends(require_roles(
                       models.UserRole.SUPER_ADMIN, models.UserRole.ADMIN, models.UserRole.TREASURER))):
    expense = models.Expense(
        category=data.category,
        description=data.description,
        amount=data.amount,
        expense_date=data.expense_date,
        billing_month=data.billing_month,
        vendor=data.vendor,
        invoice_number=data.invoice_number,
        added_by=current_user.id,
    )
    db.add(expense)
    db.commit()
    return {"message": "Expense recorded"}

@app.get("/expenses/yearly-statement")
def get_yearly_statement(year: Optional[str] = None, db: Session = Depends(get_db),
                         current_user: models.User = Depends(get_current_user)):
    user_roles = [r.strip() for r in current_user.role.split(",")] if current_user.role else []
    allowed = [models.UserRole.SUPER_ADMIN, models.UserRole.ADMIN,
               models.UserRole.TREASURER, models.UserRole.AUDITOR,
               models.UserRole.OWNER]
    if not any(r in allowed for r in user_roles):
        raise HTTPException(status_code=403, detail="Owners and above only")

    target_year = year or str(datetime.utcnow().year)

    expenses = db.query(models.Expense).filter(
        models.Expense.billing_month.startswith(target_year)
    ).all()

    payments = db.query(models.Payment).filter(
        models.Payment.billing_month.startswith(target_year),
        models.Payment.status == models.PaymentStatus.PAID,
    ).all()

    total_income = sum(p.amount for p in payments)
    total_expenses = sum(e.amount for e in expenses)

    by_month = {}
    for m in range(1, 13):
        month_key = f"{target_year}-{m:02d}"
        month_income = sum(p.amount for p in payments if p.billing_month == month_key)
        month_expenses = sum(e.amount for e in expenses if e.billing_month == month_key)
        by_month[month_key] = {"income": month_income, "expenses": month_expenses, "surplus": month_income - month_expenses}

    by_category = {}
    for e in expenses:
        cat = e.category
        by_category[cat] = by_category.get(cat, 0) + e.amount

    return {
        "year": target_year,
        "total_income": total_income,
        "total_expenses": total_expenses,
        "surplus": total_income - total_expenses,
        "by_month": by_month,
        "by_category": by_category,
        "expense_count": len(expenses),
        "payment_count": len(payments),
    }

# ─── DASHBOARD STATS ─────────────────────────────────────────────────────────

@app.get("/dashboard/stats")
def get_dashboard_stats(db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    flat = db.query(models.Flat).filter(
        (models.Flat.owner_id == current_user.id) | (models.Flat.tenant_id == current_user.id)
    ).first()

    open_tickets = db.query(models.MaintenanceTicket).filter(
        models.MaintenanceTicket.status.in_(["Open", "Assigned", "In Progress", "Escalated"])
    )
    pending_visitors = db.query(models.Visitor).filter(models.Visitor.status == "Pending")

    if flat:
        open_tickets = open_tickets.filter(models.MaintenanceTicket.flat_id == flat.id)
        pending_visitors = pending_visitors.filter(models.Visitor.flat_id == flat.id)

    billing_month = datetime.utcnow().strftime("%Y-%m")
    pending_dues = db.query(models.Payment).filter(
        models.Payment.status == models.PaymentStatus.PENDING,
        models.Payment.billing_month == billing_month,
    )
    if flat:
        pending_dues = pending_dues.filter(models.Payment.flat_id == flat.id)

    total_flats = db.query(models.Flat).count()
    occupied_flats = db.query(models.Flat).filter(models.Flat.is_occupied == True).count()
    society_score = min(100, max(0, int(80 - open_tickets.count() * 5 + (occupied_flats / max(total_flats, 1)) * 20)))

    return {
        "open_tickets": open_tickets.count(),
        "pending_visitors": pending_visitors.count(),
        "pending_dues_count": pending_dues.count(),
        "flat_number": flat.flat_number if flat else None,
        "block_name": flat.block.name if flat and flat.block else None,
        "society_score": society_score,
        "total_flats": total_flats,
        "occupied_flats": occupied_flats,
    }

# ─── WATER MANAGEMENT (existing) ──────────────────────────────────────────────

class WaterSupplyEntryCreate(BaseModel):
    source_id: str
    billing_month: str
    quantity_kl: float
    rate_per_kl: float
    total_cost: float
    invoice_reference: Optional[str] = None

class WaterMeterReadingCreate(BaseModel):
    meter_id: Optional[str] = None
    flat_id: Optional[str] = None
    meter_number: Optional[str] = None
    billing_month: str
    previous_reading: float
    current_reading: float
    reading_date: Optional[str] = None

class WaterSourceCreate(BaseModel):
    name: str
    source_type: str  # "TANKER" or "MUNICIPAL"
    description: Optional[str] = None

class MaintenanceSheetGenerate(BaseModel):
    billing_month: str
    maintenance_fee: float
    maintenance_charge_type: Optional[str] = "equally"  # "equally" or "by_size"
    parking_fee: Optional[float] = 0.0
    clubhouse_fee: Optional[float] = 0.0
    water_charge_type: str  # "dynamic" or "fixed"
    fixed_water_charge: Optional[float] = 0.0
    other_charges: Optional[float] = 0.0
    other_charges_notes: Optional[str] = None

class PaymentUpdateAmount(BaseModel):
    flat_id: str
    payment_type: str  # "Water", "Maintenance", etc.
    billing_month: str
    amount: float

class WaterReadingUpdate(BaseModel):
    flat_id: str
    billing_month: str
    consumption_kl: float

class WaterMeterCreate(BaseModel):
    flat_id: Optional[str] = None
    meter_number: str
    is_common_area: bool = False

def update_monthly_payments_water_charges(db: Session, billing_month: str):
    # Check if monthly sheet has been generated for this month
    has_sheet = db.query(models.Payment).filter(
        models.Payment.billing_month == billing_month
    ).first()
    if not has_sheet:
        return

    # Calculate latest water bill
    try:
        water_calc = services.calculate_water_bill(db, billing_month)
    except Exception as e:
        print(f"Error calculating water bill during auto-update: {e}")
        water_calc = {"error": str(e)}

    if isinstance(water_calc, dict) and "error" not in water_calc and "bill_details" in water_calc:
        for detail in water_calc["bill_details"]:
            flat_id = detail["flat_id"]
            amount = round(float(detail["total_charge"]), 2)
            
            # Find pending payment
            payment = db.query(models.Payment).filter_by(
                flat_id=flat_id,
                payment_type=models.PaymentType.WATER,
                billing_month=billing_month,
                status=models.PaymentStatus.PENDING
            ).first()
            
            if payment:
                payment.amount = amount
            else:
                # If no payment of type WATER exists but other payments exist for this flat and month
                has_flat_payments = db.query(models.Payment).filter_by(
                    flat_id=flat_id,
                    billing_month=billing_month
                ).first()
                if has_flat_payments:
                    new_payment = models.Payment(
                        flat_id=flat_id,
                        payment_type=models.PaymentType.WATER,
                        billing_month=billing_month,
                        amount=amount,
                        status=models.PaymentStatus.PENDING
                    )
                    db.add(new_payment)
    else:
        # If no water supply or calculation error, set pending water charges to 0.0
        pending_water_payments = db.query(models.Payment).filter_by(
            payment_type=models.PaymentType.WATER,
            billing_month=billing_month,
            status=models.PaymentStatus.PENDING
        ).all()
        for p in pending_water_payments:
            p.amount = 0.0

    db.commit()

@app.post("/water/supply")
def create_water_supply(entry: WaterSupplyEntryCreate, db: Session = Depends(get_db)):
    db_entry = models.WaterSupplyEntry(**entry.dict())
    db.add(db_entry)
    db.commit()
    db.refresh(db_entry)
    update_monthly_payments_water_charges(db, db_entry.billing_month)
    return db_entry

@app.post("/water/readings")
def create_meter_reading(reading: WaterMeterReadingCreate, db: Session = Depends(get_db)):
    meter_id = reading.meter_id
    if not meter_id:
        if not reading.meter_number:
            raise HTTPException(status_code=400, detail="Meter number must be provided")
        
        # Check if any meter already exists for this flat
        if reading.flat_id:
            meter = db.query(models.WaterMeter).filter(models.WaterMeter.flat_id == reading.flat_id).first()
        else:
            meter = db.query(models.WaterMeter).filter(
                models.WaterMeter.flat_id.is_(None),
                models.WaterMeter.meter_number == reading.meter_number
            ).first()
            
        if not meter:
            # Create a new meter dynamically
            meter = models.WaterMeter(flat_id=reading.flat_id, meter_number=reading.meter_number, status=models.MeterStatus.ACTIVE)
            db.add(meter)
            db.commit()
            db.refresh(meter)
        else:
            # Update meter number if changed
            if reading.flat_id and reading.meter_number and meter.meter_number != reading.meter_number:
                meter.meter_number = reading.meter_number
                db.commit()
                db.refresh(meter)
        meter_id = meter.id

    consumption = reading.current_reading - reading.previous_reading
    db_reading = models.WaterMeterReading(
        meter_id=meter_id,
        billing_month=reading.billing_month,
        previous_reading=reading.previous_reading,
        current_reading=reading.current_reading,
        consumption_kl=consumption,
        reading_date=reading.reading_date or sqlfunc.now()
    )
    db.add(db_reading)
    db.commit()
    db.refresh(db_reading)
    update_monthly_payments_water_charges(db, db_reading.billing_month)
    return db_reading

@app.get("/water/calculate-bill/{month}")
def calculate_bill(month: str, db: Session = Depends(get_db)):
    return services.calculate_water_bill(db, month)

@app.put("/water/readings/update")
def update_water_reading(data: WaterReadingUpdate, db: Session = Depends(get_db)):
    # Find the meter for this flat
    meter = db.query(models.WaterMeter).filter_by(flat_id=data.flat_id).first()
    if not meter:
        raise HTTPException(status_code=404, detail="Meter not found")
        
    # Find the reading for this meter and month
    reading = db.query(models.WaterMeterReading).filter_by(
        meter_id=meter.id,
        billing_month=data.billing_month
    ).first()
    
    if not reading:
        # Create a mock reading if none exists
        reading = models.WaterMeterReading(
            meter_id=meter.id,
            billing_month=data.billing_month,
            previous_reading=0.0,
            current_reading=data.consumption_kl,
            consumption_kl=data.consumption_kl
        )
        db.add(reading)
    else:
        reading.consumption_kl = data.consumption_kl
        reading.current_reading = reading.previous_reading + data.consumption_kl
        
    db.commit()
    db.refresh(reading)
    update_monthly_payments_water_charges(db, data.billing_month)
    return {"message": "Reading updated successfully", "consumption_kl": reading.consumption_kl}

@app.get("/water/sources")
def get_water_sources(db: Session = Depends(get_db)):
    return db.query(models.WaterSupplySource).all()

@app.post("/water/reset")
def reset_water_db(db: Session = Depends(get_db)):
    db.query(models.WaterMeterReading).delete()
    db.query(models.WaterMeter).delete()
    db.query(models.WaterSupplyEntry).delete()
    db.query(models.WaterSupplySource).delete()
    
    # Re-seed default water sources
    sources = [
        models.WaterSupplySource(name="Tanker Supply", source_type=models.WaterSourceType.TANKER),
        models.WaterSupplySource(name="Municipal Water", source_type=models.WaterSourceType.MUNICIPAL),
    ]
    db.add_all(sources)
    db.commit()

    # Clear pending water payments
    db.query(models.Payment).filter_by(
        payment_type=models.PaymentType.WATER,
        status=models.PaymentStatus.PENDING
    ).update({models.Payment.amount: 0.0})
    db.commit()

    return {"message": "Water database reset successfully"}

@app.post("/water/meters")
def create_water_meter(data: WaterMeterCreate, db: Session = Depends(get_db)):
    if not data.is_common_area and data.flat_id:
        existing = db.query(models.WaterMeter).filter_by(flat_id=data.flat_id).first()
        if existing:
            existing.meter_number = data.meter_number
            db.commit()
            return existing
            
    meter = models.WaterMeter(
        flat_id=None if data.is_common_area else data.flat_id,
        meter_number=data.meter_number,
        status=models.MeterStatus.ACTIVE
    )
    db.add(meter)
    db.commit()
    db.refresh(meter)
    return meter

@app.get("/water/readings/sheet/{month}")
def get_readings_sheet(month: str, db: Session = Depends(get_db)):
    flats = db.query(models.Flat).join(models.Block).order_by(models.Block.name, models.Flat.flat_number).all()
    meters = db.query(models.WaterMeter).all()
    meters_by_flat = {m.flat_id: m for m in meters if m.flat_id}
    common_meters = [m for m in meters if not m.flat_id]
    
    sheet_data = []
    for flat in flats:
        meter = meters_by_flat.get(flat.id)
        current_reading = None
        previous_reading = 0.0
        
        if meter:
            curr = db.query(models.WaterMeterReading).filter_by(meter_id=meter.id, billing_month=month).first()
            if curr:
                current_reading = curr.current_reading
                previous_reading = curr.previous_reading
            else:
                last = db.query(models.WaterMeterReading).filter(
                    models.WaterMeterReading.meter_id == meter.id,
                    models.WaterMeterReading.billing_month < month
                ).order_by(models.WaterMeterReading.billing_month.desc()).first()
                if last:
                    previous_reading = last.current_reading
                    
        sheet_data.append({
            "flat_id": flat.id,
            "flat_number": flat.flat_number,
            "block_name": flat.block.name if flat.block else None,
            "has_meter": meter is not None,
            "meter_number": meter.meter_number if meter else None,
            "previous_reading": previous_reading,
            "current_reading": current_reading,
            "is_common_area": False
        })
        
    for meter in common_meters:
        current_reading = None
        previous_reading = 0.0
        
        curr = db.query(models.WaterMeterReading).filter_by(meter_id=meter.id, billing_month=month).first()
        if curr:
            current_reading = curr.current_reading
            previous_reading = curr.previous_reading
        else:
            last = db.query(models.WaterMeterReading).filter(
                models.WaterMeterReading.meter_id == meter.id,
                models.WaterMeterReading.billing_month < month
            ).order_by(models.WaterMeterReading.billing_month.desc()).first()
            if last:
                previous_reading = last.current_reading
                
        sheet_data.append({
            "flat_id": None,
            "flat_number": "Common Area",
            "block_name": meter.meter_number,
            "has_meter": True,
            "meter_number": meter.meter_number,
            "previous_reading": previous_reading,
            "current_reading": current_reading,
            "is_common_area": True
        })
        
    return sheet_data

@app.post("/water/sources")
def create_water_source(data: WaterSourceCreate, db: Session = Depends(get_db)):
    db_source = models.WaterSupplySource(
        name=data.name,
        source_type=models.WaterSourceType(data.source_type),
        description=data.description
    )
    db.add(db_source)
    db.commit()
    db.refresh(db_source)
    return db_source

@app.get("/water/meters")
def get_water_meters(db: Session = Depends(get_db)):
    return db.query(models.WaterMeter).all()

@app.get("/water/meters/{meter_id}/latest-reading")
def get_latest_reading(meter_id: str, db: Session = Depends(get_db)):
    reading = db.query(models.WaterMeterReading)\
        .filter(models.WaterMeterReading.meter_id == meter_id)\
        .order_by(models.WaterMeterReading.reading_date.desc())\
        .first()
    if reading:
        return {
            "id": reading.id,
            "meter_id": reading.meter_id,
            "billing_month": reading.billing_month,
            "previous_reading": reading.previous_reading,
            "current_reading": reading.current_reading,
            "consumption_kl": reading.consumption_kl,
        }
    return {"previous_reading": 0.0, "current_reading": 0.0}

@app.post("/payments/generate-sheet")
def generate_maintenance_sheet(data: MaintenanceSheetGenerate, db: Session = Depends(get_db)):
    flats = db.query(models.Flat).all()
    if not flats:
        raise HTTPException(status_code=400, detail="No flats found in the system")
        
    billing_month = data.billing_month
    
    # Try to fetch dynamic water bill details if selected
    water_charges = {}
    if data.water_charge_type == "dynamic":
        try:
            water_calc = services.calculate_water_bill(db, billing_month)
            if isinstance(water_calc, dict) and "error" not in water_calc and "bill_details" in water_calc:
                for detail in water_calc["bill_details"]:
                    water_charges[str(detail["flat_id"])] = round(float(detail["total_charge"]), 2)
        except Exception as e:
            print(f"Error calculating dynamic water bill: {e}")

    generated_count = 0
    for flat in flats:
        # Delete existing pending payments for this month
        db.query(models.Payment).filter_by(
            flat_id=flat.id,
            billing_month=billing_month,
            status=models.PaymentStatus.PENDING
        ).delete()
        
        if data.maintenance_charge_type == "by_size":
            maintenance_amount = round(data.maintenance_fee * (flat.area_sqft or 0.0), 2)
        else:
            maintenance_amount = data.maintenance_fee

        water_amount = water_charges.get(str(flat.id), data.fixed_water_charge)

        payments_to_add = [
            models.Payment(flat_id=flat.id, payment_type=models.PaymentType.MAINTENANCE, billing_month=billing_month, amount=maintenance_amount, status=models.PaymentStatus.PENDING),
            models.Payment(flat_id=flat.id, payment_type=models.PaymentType.WATER, billing_month=billing_month, amount=water_amount, status=models.PaymentStatus.PENDING),
            models.Payment(flat_id=flat.id, payment_type=models.PaymentType.PARKING, billing_month=billing_month, amount=data.parking_fee, status=models.PaymentStatus.PENDING),
            models.Payment(flat_id=flat.id, payment_type=models.PaymentType.CLUBHOUSE, billing_month=billing_month, amount=data.clubhouse_fee, status=models.PaymentStatus.PENDING),
        ]
        
        if data.other_charges and data.other_charges > 0:
            payments_to_add.append(
                models.Payment(flat_id=flat.id, payment_type=models.PaymentType.OTHER, billing_month=billing_month, amount=data.other_charges, status=models.PaymentStatus.PENDING, notes=data.other_charges_notes)
            )
            
        db.add_all(payments_to_add)
        generated_count += len(payments_to_add)
        
    db.commit()
    return {"message": f"Successfully generated {generated_count} payment entries for {len(flats)} flats."}

@app.get("/payments/sheet/{month}")
def get_monthly_sheet(month: str, db: Session = Depends(get_db)):
    flats = db.query(models.Flat).join(models.Block).order_by(models.Block.name, models.Flat.flat_number).all()
    
    sheet_data = []
    for flat in flats:
        payments = db.query(models.Payment).filter_by(flat_id=flat.id, billing_month=month).all()
        
        flat_entry = {
            "flat_id": flat.id,
            "flat_number": flat.flat_number,
            "block_name": flat.block.name if flat.block else None,
            "maintenance": 0.0,
            "water": 0.0,
            "parking": 0.0,
            "clubhouse": 0.0,
            "other": 0.0,
            "total": 0.0,
            "status": "No Bill"
        }
        
        if payments:
            total_amount = 0.0
            paid_count = 0
            pending_count = 0
            
            for p in payments:
                ptype = p.payment_type.value if hasattr(p.payment_type, 'value') else p.payment_type
                pstatus = p.status.value if hasattr(p.status, 'value') else p.status
                
                amount = p.amount or 0.0
                total_amount += amount
                
                if ptype == "Maintenance":
                    flat_entry["maintenance"] = amount
                elif ptype == "Water":
                    flat_entry["water"] = amount
                elif ptype == "Parking":
                    flat_entry["parking"] = amount
                elif ptype == "Clubhouse":
                    flat_entry["clubhouse"] = amount
                elif ptype == "Other":
                    flat_entry["other"] = amount
                
                if pstatus == "Paid":
                    paid_count += 1
                elif pstatus == "Pending":
                    pending_count += 1
                    
            flat_entry["total"] = round(total_amount, 2)
            if pending_count > 0:
                flat_entry["status"] = "Pending"
            elif paid_count > 0:
                flat_entry["status"] = "Paid"
                
        sheet_data.append(flat_entry)
        
    return sheet_data

@app.put("/payments/update-amount")
def update_payment_amount(data: PaymentUpdateAmount, db: Session = Depends(get_db)):
    payment = db.query(models.Payment).filter_by(
        flat_id=data.flat_id,
        payment_type=models.PaymentType(data.payment_type),
        billing_month=data.billing_month
    ).first()
    
    if not payment:
        payment = models.Payment(
            flat_id=data.flat_id,
            payment_type=models.PaymentType(data.payment_type),
            billing_month=data.billing_month,
            amount=data.amount,
            status=models.PaymentStatus.PENDING
        )
        db.add(payment)
    else:
        payment.amount = data.amount
        
    db.commit()
    db.refresh(payment)
    return {"message": "Payment amount updated successfully", "amount": payment.amount}


class MarkPaidRequest(BaseModel):
    flat_id: str
    billing_month: str
    mode: str = "Cash"  # "Cash", "Cheque", etc.
    transaction_id: Optional[str] = None
    notes: Optional[str] = None

@app.post("/payments/mark-paid")
def mark_flat_payments_as_paid(
    data: MarkPaidRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_roles(models.UserRole.SUPER_ADMIN, models.UserRole.ADMIN))
):
    payments = db.query(models.Payment).filter_by(
        flat_id=data.flat_id,
        billing_month=data.billing_month,
        status=models.PaymentStatus.PENDING
    ).all()
    
    if not payments:
        raise HTTPException(status_code=400, detail="No pending payments found for this flat and month")
        
    for p in payments:
        p.status = models.PaymentStatus.PAID
        p.mode = data.mode
        p.transaction_id = data.transaction_id or f"OFFLINE{uuid.uuid4().hex[:8].upper()}"
        p.paid_at = datetime.utcnow()
        if data.notes:
            p.notes = data.notes
            
    db.commit()
    return {"message": f"Successfully marked {len(payments)} payments as Paid."}


class FinancialStatementCreate(BaseModel):
    period: str
    period_type: str = "YEAR"
    bank_balance: float = 0.0
    interest_earned: float = 0.0
    deposits_bonds: float = 0.0
    cash_on_hand: float = 0.0
    corpus_fund: float = 0.0
    other_assets: float = 0.0
    notes: Optional[str] = None

@app.post("/financial/statements")
def save_financial_statement(data: FinancialStatementCreate, db: Session = Depends(get_db)):
    # Check if a statement for this period and type already exists
    statement = db.query(models.FinancialStatement).filter_by(
        period=data.period,
        period_type=data.period_type
    ).first()

    if statement:
        # Update
        statement.bank_balance = data.bank_balance
        statement.interest_earned = data.interest_earned
        statement.deposits_bonds = data.deposits_bonds
        statement.cash_on_hand = data.cash_on_hand
        statement.corpus_fund = data.corpus_fund
        statement.other_assets = data.other_assets
        statement.notes = data.notes
    else:
        # Create
        statement = models.FinancialStatement(**data.dict())
        db.add(statement)

    db.commit()
    db.refresh(statement)
    return statement

@app.get("/financial/statements")
def get_financial_statements(period_type: str = "YEAR", db: Session = Depends(get_db)):
    return db.query(models.FinancialStatement).filter_by(period_type=period_type).order_by(models.FinancialStatement.period.desc()).all()

@app.get("/financial/report")
def generate_financial_report(period: str, period_type: str = "YEAR", db: Session = Depends(get_db)):
    # 1. Parse billing months and dates for dynamic calculation
    months_in_period = []
    if period_type == "MONTH":
        months_in_period = [period]
        start_date = f"{period}-01"
        end_date = f"{period}-31"
    else:  # YEAR: e.g. "2025-2026"
        try:
            years = period.split("-")
            sy = int(years[0])
            ey = int(years[1])
            for m in range(4, 13):
                months_in_period.append(f"{sy}-{m:02d}")
            for m in range(1, 4):
                months_in_period.append(f"{ey}-{m:02d}")
            start_date = f"{sy}-04-01"
            end_date = f"{ey}-03-31"
        except:
            # Fallback
            year_val = period.split("-")[0]
            months_in_period = [f"{year_val}-{m:02d}" for m in range(1, 13)]
            start_date = f"{year_val}-01-01"
            end_date = f"{year_val}-12-31"

    # 2. Fetch assets / manual settings if entered
    statement = db.query(models.FinancialStatement).filter_by(
        period=period,
        period_type=period_type
    ).first()

    # Dynamic accumulation from monthly statements if it is a yearly period
    if period_type == "YEAR":
        monthly_statements = db.query(models.FinancialStatement).filter(
            models.FinancialStatement.period_type == "MONTH",
            models.FinancialStatement.period.in_(months_in_period)
        ).all()
        monthly_statements = sorted(monthly_statements, key=lambda s: s.period)
        
        if monthly_statements:
            interest_earned_calc = sum((s.interest_earned or 0.0) for s in monthly_statements)
            latest_statement = monthly_statements[-1]
            bank_balance_calc = latest_statement.bank_balance if latest_statement.bank_balance is not None else 0.0
            cash_on_hand_calc = latest_statement.cash_on_hand if latest_statement.cash_on_hand is not None else 0.0
            deposits_bonds_calc = latest_statement.deposits_bonds if latest_statement.deposits_bonds is not None else 0.0
            corpus_fund_calc = latest_statement.corpus_fund if latest_statement.corpus_fund is not None else 0.0
            other_assets_calc = latest_statement.other_assets if latest_statement.other_assets is not None else 0.0
            
            bank_balance = statement.bank_balance if (statement and statement.bank_balance is not None) else bank_balance_calc
            interest_earned = statement.interest_earned if (statement and statement.interest_earned is not None) else interest_earned_calc
            deposits_bonds = statement.deposits_bonds if (statement and statement.deposits_bonds is not None) else deposits_bonds_calc
            cash_on_hand = statement.cash_on_hand if (statement and statement.cash_on_hand is not None) else cash_on_hand_calc
            corpus_fund = statement.corpus_fund if (statement and statement.corpus_fund is not None) else corpus_fund_calc
            other_assets = statement.other_assets if (statement and statement.other_assets is not None) else other_assets_calc
            notes = statement.notes if (statement and statement.notes is not None) else " | ".join([s.notes for s in monthly_statements if s.notes])
        else:
            bank_balance = statement.bank_balance if (statement and statement.bank_balance is not None) else 0.0
            interest_earned = statement.interest_earned if (statement and statement.interest_earned is not None) else 0.0
            deposits_bonds = statement.deposits_bonds if (statement and statement.deposits_bonds is not None) else 0.0
            cash_on_hand = statement.cash_on_hand if (statement and statement.cash_on_hand is not None) else 0.0
            corpus_fund = statement.corpus_fund if (statement and statement.corpus_fund is not None) else 0.0
            other_assets = statement.other_assets if (statement and statement.other_assets is not None) else 0.0
            notes = statement.notes if (statement and statement.notes is not None) else ""
    else:
        bank_balance = statement.bank_balance if (statement and statement.bank_balance is not None) else 0.0
        interest_earned = statement.interest_earned if (statement and statement.interest_earned is not None) else 0.0
        deposits_bonds = statement.deposits_bonds if (statement and statement.deposits_bonds is not None) else 0.0
        cash_on_hand = statement.cash_on_hand if (statement and statement.cash_on_hand is not None) else 0.0
        corpus_fund = statement.corpus_fund if (statement and statement.corpus_fund is not None) else 0.0
        other_assets = statement.other_assets if (statement and statement.other_assets is not None) else 0.0
        notes = statement.notes if (statement and statement.notes is not None) else ""

    # 3. Calculate dynamic collections from payments in the period
    # Filter payments that are paid and billing_month belongs to period
    paid_payments = db.query(models.Payment).filter(
        models.Payment.status == models.PaymentStatus.PAID,
        models.Payment.billing_month.in_(months_in_period)
    ).all()

    maintenance_collected = 0.0
    water_collected = 0.0
    parking_collected = 0.0
    clubhouse_collected = 0.0
    other_collected = 0.0

    for p in paid_payments:
        ptype = p.payment_type.value if hasattr(p.payment_type, 'value') else p.payment_type
        amount = p.amount or 0.0
        if ptype == "Maintenance":
            maintenance_collected += amount
        elif ptype == "Water":
            water_collected += amount
        elif ptype == "Parking":
            parking_collected += amount
        elif ptype == "Clubhouse":
            clubhouse_collected += amount
        else:
            other_collected += amount

    # 4. Calculate dynamic expenses from Expenses table
    # Filter expenses that fall in dates
    expenses_in_db = db.query(models.Expense).filter(
        models.Expense.expense_date >= start_date,
        models.Expense.expense_date <= end_date
    ).all()

    total_expenses = 0.0
    expenses_breakdown = {}
    for e in expenses_in_db:
        cat = e.category.value if hasattr(e.category, 'value') else e.category
        amount = e.amount or 0.0
        total_expenses += amount
        expenses_breakdown[cat] = expenses_breakdown.get(cat, 0.0) + amount

    # 5. Calculate monthly breakup for yearly statements
    monthly_breakdown = []
    if period_type == "YEAR":
        for m_str in months_in_period:
            # Monthly collections
            m_payments = db.query(models.Payment).filter(
                models.Payment.status == models.PaymentStatus.PAID,
                models.Payment.billing_month == m_str
            ).all()
            
            m_maintenance = sum((p.amount or 0.0) for p in m_payments if (p.payment_type.value if hasattr(p.payment_type, 'value') else p.payment_type) == "Maintenance")
            m_water = sum((p.amount or 0.0) for p in m_payments if (p.payment_type.value if hasattr(p.payment_type, 'value') else p.payment_type) == "Water")
            m_parking = sum((p.amount or 0.0) for p in m_payments if (p.payment_type.value if hasattr(p.payment_type, 'value') else p.payment_type) == "Parking")
            m_clubhouse = sum((p.amount or 0.0) for p in m_payments if (p.payment_type.value if hasattr(p.payment_type, 'value') else p.payment_type) == "Clubhouse")
            m_other = sum((p.amount or 0.0) for p in m_payments if (p.payment_type.value if hasattr(p.payment_type, 'value') else p.payment_type) not in ["Maintenance", "Water", "Parking", "Clubhouse"])
            
            m_total_collections = m_maintenance + m_water + m_parking + m_clubhouse + m_other
            
            # Monthly expenses
            m_expenses = db.query(models.Expense).filter(
                models.Expense.billing_month == m_str
            ).all()
            m_total_expenses = sum((e.amount or 0.0) for e in m_expenses)
            
            monthly_breakdown.append({
                "month": m_str,
                "maintenance": m_maintenance,
                "water": m_water,
                "parking": m_parking,
                "clubhouse": m_clubhouse,
                "other": m_other,
                "total_collections": m_total_collections,
                "total_expenses": m_total_expenses,
                "surplus": m_total_collections - m_total_expenses
            })

    # Calculate net surplus
    total_collections = maintenance_collected + water_collected + parking_collected + clubhouse_collected + other_collected
    net_surplus = total_collections + interest_earned - total_expenses

    return {
        "period": period,
        "period_type": period_type,
        "assets": {
            "bank_balance": bank_balance,
            "interest_earned": interest_earned,
            "deposits_bonds": deposits_bonds,
            "cash_on_hand": cash_on_hand,
            "corpus_fund": corpus_fund,
            "other_assets": other_assets,
        },
        "collections": {
            "maintenance": maintenance_collected,
            "water": water_collected,
            "parking": parking_collected,
            "clubhouse": clubhouse_collected,
            "other": other_collected,
            "total": total_collections
        },
        "expenses": {
            "total": total_expenses,
            "breakdown": expenses_breakdown
        },
        "net_surplus": net_surplus,
        "notes": notes,
        "monthly_breakdown": monthly_breakdown
    }


