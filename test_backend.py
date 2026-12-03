import sys
import os
sys.path.append(os.getcwd())

from backend.database import SessionLocal, engine
from backend import models, services
from backend.models import User, Block, Flat, WaterMeter, WaterSupplySource, WaterSourceType, UserRole
import uuid

# Re-create tables
models.Base.metadata.drop_all(bind=engine)
models.Base.metadata.create_all(bind=engine)

db = SessionLocal()

def run_test():
    print("Initializing test data...")
    
    # 1. Create Data
    admin = User(full_name="Super Admin", email="admin@apt.com", role=UserRole.SUPER_ADMIN)
    db.add(admin)
    
    block_a = Block(name="Block A")
    db.add(block_a)
    db.commit()
    
    # Create Flat & Owner
    owner = User(full_name="John Owner", email="john@apt.com", role=UserRole.OWNER)
    db.add(owner)
    db.commit() # Get IDs
    
    flat_101 = Flat(block_id=block_a.id, flat_number="101", owner_id=owner.id)
    db.add(flat_101)
    db.commit()
    
    # Water Meter
    meter = WaterMeter(flat_id=flat_101.id, meter_number="WM-101")
    db.add(meter)
    
    # Water Source
    tanker = WaterSupplySource(name="Quick Water Inc", source_type=WaterSourceType.TANKER)
    db.add(tanker)
    db.commit()
    
    print("Adding Readings and Supply entries...")
    billing_month = "2023-10"
    
    # Supply Entry
    supply = models.WaterSupplyEntry(
        source_id=tanker.id,
        billing_month=billing_month,
        quantity_kl=500.0,
        rate_per_kl=100.0, # Expensive water!
        total_cost=50000.0
    )
    db.add(supply)
    
    # Meter Reading
    reading = models.WaterMeterReading(
        meter_id=meter.id,
        billing_month=billing_month,
        previous_reading=100.0,
        current_reading=110.0,
        consumption_kl=10.0
    )
    db.add(reading)
    db.commit()
    
    print("Calculating Bill...")
    result = services.calculate_water_bill(db, billing_month)
    
    print("Calculation Result:")
    import json
    print(json.dumps(result, indent=2))
    
    print("Test Complete.")

if __name__ == "__main__":
    try:
        run_test()
    finally:
        db.close()
