from backend.database import SessionLocal, engine
from backend import models
from backend.models import User, Block, Flat, WaterMeter, WaterSupplySource, WaterSourceType, UserRole
import uuid
import datetime

# Create tables
models.Base.metadata.create_all(bind=engine)

db = SessionLocal()

def seed():
    print("Seeding data...")
    
    # 1. Create or Get Admin
    if not db.query(User).filter_by(email="admin@apt.com").first():
        admin = User(full_name="Super Admin", email="admin@apt.com", role=UserRole.SUPER_ADMIN)
        db.add(admin)
    
    # 2. Block
    block = db.query(Block).filter_by(name="Block A").first()
    if not block:
        block = Block(name="Block A")
        db.add(block)
        db.commit() # ID needed

    # 3. Create 5 Flats with Owners
    for i in range(101, 106):
        flat_num = str(i)
        email = f"owner{flat_num}@apt.com"
        owner = db.query(User).filter_by(email=email).first()
        if not owner:
            owner = User(full_name=f"Owner {flat_num}", email=email, role=UserRole.OWNER, phone_number=f"9876500{flat_num}")
            db.add(owner)
            db.commit()
        
        flat = db.query(Flat).filter_by(flat_number=flat_num).first()
        if not flat:
            flat = Flat(block_id=block.id, flat_number=flat_num, owner_id=owner.id)
            db.add(flat)
            db.commit()
            
            # Water Meter
            meter_num = f"WM-{flat_num}"
            meter = WaterMeter(flat_id=flat.id, meter_number=meter_num)
            db.add(meter)
            db.commit()

    # 4. Water Source
    source = db.query(WaterSupplySource).first()
    if not source:
        source = WaterSupplySource(name="Municipal Corp", source_type=WaterSourceType.MUNICIPAL)
        db.add(source)
        db.commit()

    # 5. Add Data for Current Month
    current_month = datetime.date.today().strftime("%Y-%m")
    print(f"Adding data for {current_month}...")
    
    # Supply
    if not db.query(models.WaterSupplyEntry).filter_by(billing_month=current_month).first():
        db.add(models.WaterSupplyEntry(
            source_id=source.id,
            billing_month=current_month,
            quantity_kl=2000.0,
            rate_per_kl=50.0,
            total_cost=100000.0,
            entry_date=datetime.datetime.now()
        ))
    
    # Readings for all meters
    meters = db.query(WaterMeter).all()
    for meter in meters:
        if not db.query(models.WaterMeterReading).filter_by(meter_id=meter.id, billing_month=current_month).first():
            db.add(models.WaterMeterReading(
                meter_id=meter.id,
                billing_month=current_month,
                previous_reading=1000.0,
                current_reading=1015.0, # 15 KL consumption
                consumption_kl=15.0,
                reading_date=datetime.datetime.now()
            ))
    
    db.commit()
    print("Seeding Complete!")

if __name__ == "__main__":
    try:
        seed()
    finally:
        db.close()
