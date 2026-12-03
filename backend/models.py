from sqlalchemy import Boolean, Column, ForeignKey, Integer, String, Float, Date, Enum, Text, DateTime, JSON
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
import enum
from .database import Base
import uuid


def generate_uuid():
    return str(uuid.uuid4())


# ─── Enums ────────────────────────────────────────────────────────────────────

class UserRole(str, enum.Enum):
    SUPER_ADMIN = "SUPER_ADMIN"
    ADMIN = "ADMIN"
    OWNER = "OWNER"
    TENANT = "TENANT"
    TECHNICIAN = "TECHNICIAN"
    SECURITY = "SECURITY"
    AUDITOR = "AUDITOR"
    TREASURER = "TREASURER"

class WaterSourceType(str, enum.Enum):
    TANKER = "TANKER"
    MUNICIPAL = "MUNICIPAL"

class MeterStatus(str, enum.Enum):
    ACTIVE = "ACTIVE"
    INACTIVE = "INACTIVE"

class TicketCategory(str, enum.Enum):
    HVAC = "HVAC"
    PLUMBING = "Plumbing"
    ELECTRICAL = "Electrical"
    PAINTING = "Painting"
    CARPENTRY = "Carpentry"
    GENERAL = "General"
    SECURITY = "Security"
    HOUSEKEEPING = "Housekeeping"

class TicketPriority(str, enum.Enum):
    LOW = "Low"
    MEDIUM = "Medium"
    HIGH = "High"
    URGENT = "Urgent"

class TicketStatus(str, enum.Enum):
    OPEN = "Open"
    ASSIGNED = "Assigned"
    IN_PROGRESS = "In Progress"
    RESOLVED = "Resolved"
    CLOSED = "Closed"
    ESCALATED = "Escalated"

class VisitorStatus(str, enum.Enum):
    PENDING = "Pending"
    APPROVED = "Approved"
    DENIED = "Denied"
    COMPLETED = "Completed"
    EXPIRED = "Expired"

class PaymentType(str, enum.Enum):
    MAINTENANCE = "Maintenance"
    WATER = "Water"
    PARKING = "Parking"
    CLUBHOUSE = "Clubhouse"
    PENALTY = "Penalty"
    OTHER = "Other"

class PaymentStatus(str, enum.Enum):
    PENDING = "Pending"
    PAID = "Paid"
    OVERDUE = "Overdue"
    PARTIAL = "Partial"

class PaymentMode(str, enum.Enum):
    UPI = "UPI"
    NEFT = "NEFT"
    CASH = "Cash"
    CHEQUE = "Cheque"
    CARD = "Card"
    ONLINE = "Online"

class AmenityType(str, enum.Enum):
    POOL = "Swimming Pool"
    GYM = "Gym"
    TENNIS = "Tennis Court"
    CLUBHOUSE = "Clubhouse"
    BADMINTON = "Badminton Court"
    PARTY_HALL = "Party Hall"

class AmenityStatus(str, enum.Enum):
    AVAILABLE = "Available"
    BOOKED = "Booked"
    MAINTENANCE = "Maintenance"
    DISABLED = "Disabled"

class BookingStatus(str, enum.Enum):
    CONFIRMED = "Confirmed"
    PENDING = "Pending"
    CANCELLED = "Cancelled"
    COMPLETED = "Completed"

class NoticeTag(str, enum.Enum):
    OFFICIAL = "Official"
    MAINTENANCE = "Maintenance"
    SECURITY = "Security"
    FINANCIAL = "Financial"
    EVENT = "Event"
    GENERAL = "General"

class ExpenseCategory(str, enum.Enum):
    SALARY = "Salary"
    UTILITIES = "Utilities"
    REPAIRS = "Repairs"
    AMC = "AMC"
    LEGAL = "Legal"
    EVENT = "Event"
    WATER = "Water"
    SECURITY = "Security"
    HOUSEKEEPING = "Housekeeping"
    OTHER = "Other"


# ─── Core Tables ───────────────────────────────────────────────────────────────

class CommunitySettings(Base):
    __tablename__ = "community_settings"

    id = Column(String, primary_key=True, default=generate_uuid)
    name = Column(String, nullable=False)
    address = Column(String, nullable=True)
    city = Column(String, nullable=True)
    total_flats = Column(Integer, nullable=True)
    logo_url = Column(String, nullable=True)
    maintenance_fee = Column(Float, default=2500.0)
    parking_fee = Column(Float, default=500.0)
    clubhouse_fee = Column(Float, default=200.0)
    enable_visitors = Column(Boolean, default=True)
    enable_tickets = Column(Boolean, default=True)
    enable_amenities = Column(Boolean, default=True)
    enable_finances = Column(Boolean, default=True)
    water_meters_exist = Column(Boolean, default=True)
    water_distribution_type = Column(String, default="EQUALLY")
    otp_channel = Column(String, default="SMS")
    created_at = Column(DateTime, default=func.now())


class User(Base):
    __tablename__ = "users"

    id = Column(String, primary_key=True, default=generate_uuid)
    full_name = Column(String, index=True)
    email = Column(String, unique=True, index=True, nullable=True)
    phone_number = Column(String, unique=True, index=True, nullable=True)
    hashed_password = Column(String, nullable=True)
    role = Column(String, default="OWNER")
    is_active = Column(Boolean, default=True)
    alt_phone = Column(String, nullable=True)
    alt_email = Column(String, nullable=True)
    avatar_url = Column(String, nullable=True)
    created_at = Column(DateTime, default=func.now())

    # Relationships
    owned_flats = relationship("Flat", back_populates="owner", foreign_keys="Flat.owner_id")
    rented_flats = relationship("Flat", back_populates="tenant", foreign_keys="Flat.tenant_id")
    tickets_raised = relationship("MaintenanceTicket", back_populates="raised_by_user", foreign_keys="MaintenanceTicket.raised_by")
    tickets_assigned = relationship("MaintenanceTicket", back_populates="assigned_tech", foreign_keys="MaintenanceTicket.assigned_to")
    otp_sessions = relationship("OTPSession", back_populates="user")
    uploaded_documents = relationship("Document", back_populates="uploaded_by")


class Block(Base):
    __tablename__ = "blocks"

    id = Column(String, primary_key=True, default=generate_uuid)
    name = Column(String, unique=True, index=True)
    flats = relationship("Flat", back_populates="block")


class Flat(Base):
    __tablename__ = "flats"

    id = Column(String, primary_key=True, default=generate_uuid)
    block_id = Column(String, ForeignKey("blocks.id"))
    flat_number = Column(String, index=True)
    area_sqft = Column(Float, nullable=True)
    floor_number = Column(Integer, nullable=True)
    owner_id = Column(String, ForeignKey("users.id"), nullable=True)
    tenant_id = Column(String, ForeignKey("users.id"), nullable=True)
    is_occupied = Column(Boolean, default=True)
    parking_slot = Column(String, nullable=True)

    block = relationship("Block", back_populates="flats")
    owner = relationship("User", foreign_keys=[owner_id], back_populates="owned_flats")
    tenant = relationship("User", foreign_keys=[tenant_id], back_populates="rented_flats")
    water_meter = relationship("WaterMeter", uselist=False, back_populates="flat")
    tickets = relationship("MaintenanceTicket", back_populates="flat")
    visitors = relationship("Visitor", back_populates="flat")
    payments = relationship("Payment", back_populates="flat")


# ─── Auth ─────────────────────────────────────────────────────────────────────

class OTPSession(Base):
    __tablename__ = "otp_sessions"

    id = Column(String, primary_key=True, default=generate_uuid)
    phone_number = Column(String, index=True)
    otp_code = Column(String)
    user_id = Column(String, ForeignKey("users.id"), nullable=True)
    is_used = Column(Boolean, default=False)
    created_at = Column(DateTime, default=func.now())
    expires_at = Column(DateTime, nullable=True)

    user = relationship("User", back_populates="otp_sessions")


# ─── Maintenance Tickets ───────────────────────────────────────────────────────

class MaintenanceTicket(Base):
    __tablename__ = "maintenance_tickets"

    id = Column(String, primary_key=True, default=generate_uuid)
    ticket_number = Column(String, unique=True, index=True)
    flat_id = Column(String, ForeignKey("flats.id"), nullable=True)
    raised_by = Column(String, ForeignKey("users.id"))
    assigned_to = Column(String, ForeignKey("users.id"), nullable=True)

    category = Column(Enum(TicketCategory))
    title = Column(String)
    description = Column(Text, nullable=True)
    location = Column(String, nullable=True)
    priority = Column(Enum(TicketPriority), default=TicketPriority.MEDIUM)
    status = Column(Enum(TicketStatus), default=TicketStatus.OPEN)
    progress = Column(Integer, default=0)  # 0–100

    preferred_date = Column(String, nullable=True)
    preferred_time_slot = Column(String, nullable=True)
    photo_url = Column(String, nullable=True)

    notes = Column(Text, nullable=True)
    resolution_notes = Column(Text, nullable=True)

    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())
    resolved_at = Column(DateTime, nullable=True)

    flat = relationship("Flat", back_populates="tickets")
    raised_by_user = relationship("User", foreign_keys=[raised_by], back_populates="tickets_raised")
    assigned_tech = relationship("User", foreign_keys=[assigned_to], back_populates="tickets_assigned")


# ─── Visitor Management ────────────────────────────────────────────────────────

class Visitor(Base):
    __tablename__ = "visitors"

    id = Column(String, primary_key=True, default=generate_uuid)
    flat_id = Column(String, ForeignKey("flats.id"))
    visitor_name = Column(String)
    visitor_phone = Column(String, nullable=True)
    visitor_vehicle = Column(String, nullable=True)
    purpose = Column(String, nullable=True)

    status = Column(Enum(VisitorStatus), default=VisitorStatus.PENDING)
    is_pre_approved = Column(Boolean, default=False)
    qr_token = Column(String, nullable=True, unique=True)
    otp_code = Column(String, nullable=True)

    expected_arrival = Column(DateTime, nullable=True)
    actual_arrival = Column(DateTime, nullable=True)
    actual_departure = Column(DateTime, nullable=True)

    approved_by = Column(String, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=func.now())

    flat = relationship("Flat", back_populates="visitors")


# ─── Payments ─────────────────────────────────────────────────────────────────

class Payment(Base):
    __tablename__ = "payments"

    id = Column(String, primary_key=True, default=generate_uuid)
    flat_id = Column(String, ForeignKey("flats.id"))
    payment_type = Column(Enum(PaymentType))
    billing_month = Column(String)  # YYYY-MM
    amount = Column(Float)
    status = Column(Enum(PaymentStatus), default=PaymentStatus.PENDING)
    mode = Column(Enum(PaymentMode), nullable=True)
    transaction_id = Column(String, nullable=True)
    paid_at = Column(DateTime, nullable=True)
    due_date = Column(String, nullable=True)
    notes = Column(String, nullable=True)
    created_at = Column(DateTime, default=func.now())

    flat = relationship("Flat", back_populates="payments")


# ─── Amenities ────────────────────────────────────────────────────────────────

class Amenity(Base):
    __tablename__ = "amenities"

    id = Column(String, primary_key=True, default=generate_uuid)
    name = Column(Enum(AmenityType))
    description = Column(Text, nullable=True)
    capacity = Column(Integer, default=10)
    hourly_rate = Column(Float, default=0.0)
    open_time = Column(String, default="06:00")
    close_time = Column(String, default="22:00")
    status = Column(Enum(AmenityStatus), default=AmenityStatus.AVAILABLE)
    image_url = Column(String, nullable=True)
    rules = Column(Text, nullable=True)

    bookings = relationship("AmenityBooking", back_populates="amenity")


class AmenityBooking(Base):
    __tablename__ = "amenity_bookings"

    id = Column(String, primary_key=True, default=generate_uuid)
    amenity_id = Column(String, ForeignKey("amenities.id"))
    booked_by = Column(String, ForeignKey("users.id"))
    flat_id = Column(String, ForeignKey("flats.id"), nullable=True)
    booking_date = Column(String)      # YYYY-MM-DD
    start_time = Column(String)        # HH:MM
    end_time = Column(String)          # HH:MM
    attendees = Column(Integer, default=1)
    status = Column(Enum(BookingStatus), default=BookingStatus.CONFIRMED)
    amount_paid = Column(Float, default=0.0)
    notes = Column(String, nullable=True)
    created_at = Column(DateTime, default=func.now())

    amenity = relationship("Amenity", back_populates="bookings")
    booked_by_user = relationship("User", foreign_keys=[booked_by])


# ─── Notices ──────────────────────────────────────────────────────────────────

class Notice(Base):
    __tablename__ = "notices"

    id = Column(String, primary_key=True, default=generate_uuid)
    title = Column(String)
    content = Column(Text)
    tag = Column(Enum(NoticeTag), default=NoticeTag.GENERAL)
    author_id = Column(String, ForeignKey("users.id"))
    target_audience = Column(String, default="ALL")
    file_url = Column(String, nullable=True)
    file_name = Column(String, nullable=True)
    is_pinned = Column(Boolean, default=False)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=func.now())
    expires_at = Column(DateTime, nullable=True)

    author = relationship("User", foreign_keys=[author_id])


# ─── Expenses & Financial ─────────────────────────────────────────────────────

class Expense(Base):
    __tablename__ = "expenses"

    id = Column(String, primary_key=True, default=generate_uuid)
    category = Column(Enum(ExpenseCategory))
    description = Column(String)
    amount = Column(Float)
    expense_date = Column(String)     # YYYY-MM-DD
    billing_month = Column(String)   # YYYY-MM
    vendor = Column(String, nullable=True)
    invoice_number = Column(String, nullable=True)
    added_by = Column(String, ForeignKey("users.id"))
    approved = Column(Boolean, default=False)
    receipt_url = Column(String, nullable=True)
    created_at = Column(DateTime, default=func.now())

    added_by_user = relationship("User", foreign_keys=[added_by])


# ─── Water Management (existing, preserved) ───────────────────────────────────

class WaterMeter(Base):
    __tablename__ = "water_meters"

    id = Column(String, primary_key=True, default=generate_uuid)
    flat_id = Column(String, ForeignKey("flats.id"), unique=True)
    meter_number = Column(String, index=True)
    installation_date = Column(DateTime, default=func.now())
    status = Column(Enum(MeterStatus), default=MeterStatus.ACTIVE)

    flat = relationship("Flat", back_populates="water_meter")
    readings = relationship("WaterMeterReading", back_populates="meter")


class WaterMeterReading(Base):
    __tablename__ = "water_meter_readings"

    id = Column(String, primary_key=True, default=generate_uuid)
    meter_id = Column(String, ForeignKey("water_meters.id"))
    reading_date = Column(DateTime, default=func.now())
    billing_month = Column(String)
    previous_reading = Column(Float, default=0.0)
    current_reading = Column(Float, default=0.0)
    consumption_kl = Column(Float, default=0.0)
    verified = Column(Boolean, default=False)

    meter = relationship("WaterMeter", back_populates="readings")


class WaterSupplySource(Base):
    __tablename__ = "water_supply_sources"

    id = Column(String, primary_key=True, default=generate_uuid)
    name = Column(String)
    source_type = Column(Enum(WaterSourceType))
    description = Column(String, nullable=True)

    entries = relationship("WaterSupplyEntry", back_populates="source")


class WaterSupplyEntry(Base):
    __tablename__ = "water_supply_entries"

    id = Column(String, primary_key=True, default=generate_uuid)
    source_id = Column(String, ForeignKey("water_supply_sources.id"))
    entry_date = Column(DateTime, default=func.now())
    billing_month = Column(String)
    quantity_kl = Column(Float)
    rate_per_kl = Column(Float)
    total_cost = Column(Float)
    invoice_reference = Column(String, nullable=True)

    source = relationship("WaterSupplySource", back_populates="entries")


class FinancialStatement(Base):
    __tablename__ = "financial_statements"

    id = Column(String, primary_key=True, default=generate_uuid)
    period = Column(String, nullable=False, index=True)  # e.g., "2025-2026" (Year) or "2026-05" (Month)
    period_type = Column(String, default="YEAR")         # "YEAR" or "MONTH"
    bank_balance = Column(Float, default=0.0)
    interest_earned = Column(Float, default=0.0)
    deposits_bonds = Column(Float, default=0.0)
    cash_on_hand = Column(Float, default=0.0)
    corpus_fund = Column(Float, default=0.0)
    other_assets = Column(Float, default=0.0)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=func.now())


class Document(Base):
    __tablename__ = "documents"

    id = Column(String, primary_key=True, default=generate_uuid)
    title = Column(String, nullable=False)
    category = Column(String, nullable=False)  # e.g., "AMC", "Bill", "Voucher", "General", "Other"
    file_name = Column(String, nullable=False)
    file_path = Column(String, nullable=False)
    file_size = Column(String, nullable=True)
    uploaded_by_id = Column(String, ForeignKey("users.id"))
    uploaded_at = Column(DateTime, default=func.now())

    uploaded_by = relationship("User", back_populates="uploaded_documents")

