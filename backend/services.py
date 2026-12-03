from sqlalchemy.orm import Session
from sqlalchemy import func
from . import models
from datetime import date

def calculate_water_bill(db: Session, billing_month: str):
    """
    Calculates the water bill distribution for a given month (YYYY-MM).
    """
    # 1. Total Supply
    total_supply_cost = db.query(func.sum(models.WaterSupplyEntry.total_cost))\
        .filter(models.WaterSupplyEntry.billing_month == billing_month).scalar() or 0.0
    
    total_supply_qty = db.query(func.sum(models.WaterSupplyEntry.quantity_kl))\
        .filter(models.WaterSupplyEntry.billing_month == billing_month).scalar() or 0.0

    if total_supply_qty == 0:
        return {"error": "No water supply recorded for this month"}

    # Fetch settings
    settings = db.query(models.CommunitySettings).first()
    meters_exist = settings.water_meters_exist if settings else True
    distribution_type = settings.water_distribution_type if settings else "EQUALLY"

    # Query all flats
    flats = db.query(models.Flat).join(models.Block).order_by(models.Block.name, models.Flat.flat_number).all()
    num_flats = len(flats) or 1

    if not meters_exist:
        # If no meters exist:
        effective_cost_per_kl = total_supply_cost / total_supply_qty if total_supply_qty > 0 else 0.0
        water_difference = 0.0
        results = []
        
        if distribution_type == "BY_SIZE":
            total_size = sum(flat.area_sqft or 1000.0 for flat in flats) or 1.0
            for flat in flats:
                size = flat.area_sqft or 1000.0
                flat_water_charge = (size / total_size) * total_supply_cost
                results.append({
                    "flat_id": flat.id,
                    "flat_number": flat.flat_number,
                    "block_name": flat.block.name if flat.block else None,
                    "metered_consumption": 0.0,
                    "difference_share": 0.0,
                    "final_consumption": 0.0,
                    "cost_per_kl": effective_cost_per_kl,
                    "total_charge": flat_water_charge
                })
        else: # EQUALLY
            flat_water_charge = total_supply_cost / num_flats
            for flat in flats:
                results.append({
                    "flat_id": flat.id,
                    "flat_number": flat.flat_number,
                    "block_name": flat.block.name if flat.block else None,
                    "metered_consumption": 0.0,
                    "difference_share": 0.0,
                    "final_consumption": 0.0,
                    "cost_per_kl": effective_cost_per_kl,
                    "total_charge": flat_water_charge
                })
                
        return {
            "month": billing_month,
            "total_supply_kl": total_supply_qty,
            "total_cost": total_supply_cost,
            "cost_per_kl": effective_cost_per_kl,
            "total_individual_consumption": 0.0,
            "water_difference": water_difference,
            "bill_details": results
        }

    # 2. Total Individual Consumption
    # Sum of all meter readings for this month (excluding common area meters)
    total_individual_consumption = db.query(func.sum(models.WaterMeterReading.consumption_kl))\
        .join(models.WaterMeter, models.WaterMeter.id == models.WaterMeterReading.meter_id)\
        .filter(models.WaterMeterReading.billing_month == billing_month)\
        .filter(models.WaterMeter.flat_id.isnot(None)).scalar() or 0.0

    # 3. Common Area Consumption (Sum of common area meter readings)
    common_area_consumption = db.query(func.sum(models.WaterMeterReading.consumption_kl))\
        .join(models.WaterMeter, models.WaterMeter.id == models.WaterMeterReading.meter_id)\
        .filter(models.WaterMeterReading.billing_month == billing_month)\
        .filter(models.WaterMeter.flat_id.is_(None)).scalar() or 0.0

    # 4. Math override requested:
    # Per liter/KL charge = total supply cost / (total individual metered + common area metered)
    total_metered_water = total_individual_consumption + common_area_consumption
    if total_metered_water > 0:
        effective_cost_per_kl = total_supply_cost / total_metered_water
    else:
        effective_cost_per_kl = 0.0

    # Unmetered loss (difference)
    water_difference = total_supply_qty - total_metered_water

    # Common area consumption shared equally across all flats (in KL)
    common_area_share_per_flat = common_area_consumption / num_flats

    # Get readings mapped by flat_id
    readings = db.query(models.WaterMeterReading)\
        .join(models.WaterMeter, models.WaterMeter.id == models.WaterMeterReading.meter_id)\
        .filter(models.WaterMeterReading.billing_month == billing_month)\
        .filter(models.WaterMeter.flat_id.isnot(None)).all()
    readings_by_flat = {r.meter.flat_id: r.consumption_kl for r in readings if r.meter}

    results = []
    for flat in flats:
        metered_consumption = readings_by_flat.get(flat.id, 0.0)
        
        # Common area share in KL is the difference share for the flat
        flat_difference_share = common_area_share_per_flat
        final_flat_consumption = metered_consumption + flat_difference_share
        
        flat_water_charge = final_flat_consumption * effective_cost_per_kl
        
        results.append({
            "flat_id": flat.id,
            "flat_number": flat.flat_number,
            "block_name": flat.block.name if flat.block else None,
            "metered_consumption": metered_consumption,
            "difference_share": flat_difference_share,
            "final_consumption": final_flat_consumption,
            "cost_per_kl": effective_cost_per_kl,
            "total_charge": flat_water_charge
        })
        
    return {
        "month": billing_month,
        "total_supply_kl": total_supply_qty,
        "total_cost": total_supply_cost,
        "cost_per_kl": effective_cost_per_kl,
        "total_individual_consumption": total_individual_consumption,
        "water_difference": water_difference,
        "bill_details": results
    }
