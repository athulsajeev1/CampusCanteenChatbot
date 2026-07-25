from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func, desc, and_
from datetime import date, datetime, timedelta
from typing import List, Dict, Any
from app.database.connection import get_db
from app.api.dependencies import get_current_admin
from app.database.models import Order, OrderItem, MenuItem, Student, Admin

router = APIRouter(prefix="/analytics", tags=["Dashboard Analytics"])

@router.get("/metrics")
def get_dashboard_metrics(
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """Retrieve high-level dashboard KPI numbers."""
    today = date.today()
    
    # 1. Total revenue today
    revenue_today = db.query(func.sum(Order.total_price)).filter(
        and_(
            Order.pickup_date == today,
            Order.status != "Cancelled"
        )
    ).scalar() or 0.0
    
    # 2. Total pre-bookings count today
    bookings_today = db.query(func.count(Order.id)).filter(
        Order.pickup_date == today
    ).scalar() or 0
    
    # 3. Pending/Preparing queue size
    active_queue = db.query(func.count(Order.id)).filter(
        Order.status.in_(["Pending", "Accepted", "Preparing"])
    ).scalar() or 0
    
    # 4. Total students registered
    total_students = db.query(func.count(Student.id)).scalar() or 0

    return {
        "revenue_today": float(revenue_today),
        "bookings_today": int(bookings_today),
        "active_queue_count": int(active_queue),
        "total_students_registered": int(total_students)
    }

@router.get("/sales")
def get_sales_charts(
    period: str = "daily", # daily, weekly, monthly
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """Get sales revenue data aggregated by daily, weekly, or monthly intervals."""
    # Group by date / week / month
    if period == "weekly":
        # Group by week (7 days intervals leading up to today)
        # For simplicity and DB compatibility, we aggregate past 7 days sales
        start_date = date.today() - timedelta(days=7)
        sales_query = db.query(
            Order.pickup_date.label("label_date"),
            func.sum(Order.total_price).label("sales_sum")
        ).filter(
            and_(
                Order.pickup_date >= start_date,
                Order.status != "Cancelled"
            )
        ).group_by(Order.pickup_date).order_by(Order.pickup_date).all()
        
        labels = [str(item.label_date) for item in sales_query]
        data = [float(item.sales_sum) for item in sales_query]
        
    elif period == "monthly":
        # Group by month (past 30 days)
        start_date = date.today() - timedelta(days=30)
        sales_query = db.query(
            Order.pickup_date.label("label_date"),
            func.sum(Order.total_price).label("sales_sum")
        ).filter(
            and_(
                Order.pickup_date >= start_date,
                Order.status != "Cancelled"
            )
        ).group_by(Order.pickup_date).order_by(Order.pickup_date).all()
        
        labels = [str(item.label_date) for item in sales_query]
        data = [float(item.sales_sum) for item in sales_query]
    else:
        # daily (default, past 24 hours / today)
        today = date.today()
        sales_query = db.query(
            Order.pickup_time_slot.label("slot"),
            func.sum(Order.total_price).label("sales_sum")
        ).filter(
            and_(
                Order.pickup_date == today,
                Order.status != "Cancelled"
            )
        ).group_by(Order.pickup_time_slot).order_by(Order.pickup_time_slot).all()
        
        labels = [item.slot for item in sales_query]
        data = [float(item.sales_sum) for item in sales_query]

    # Fallback default values if no orders exist yet to draw empty charts beautifully
    if not labels:
        labels = ["09:00-09:15", "12:00-12:15", "13:00-13:15", "15:00-15:15"]
        data = [0.0, 0.0, 0.0, 0.0]

    return {
        "labels": labels,
        "data": data
    }

@router.get("/peak-hours")
def get_peak_hour_analytics(
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """Aggregate total bookings per pickup slot to visualize peak hours."""
    query = db.query(
        Order.pickup_time_slot.label("slot"),
        func.count(Order.id).label("booking_count")
    ).filter(
        Order.status != "Cancelled"
    ).group_by(Order.pickup_time_slot).order_by(desc("booking_count")).limit(10).all()

    # Sort slots chronologically for better reading
    query_sorted = sorted(query, key=lambda x: x.slot)

    labels = [item.slot for item in query_sorted]
    data = [int(item.booking_count) for item in query_sorted]

    if not labels:
        labels = ["12:00-12:15", "12:15-12:30", "12:30-12:45", "13:00-13:15"]
        data = [0, 0, 0, 0]

    return {
        "labels": labels,
        "data": data
    }

@router.get("/popular-foods")
def get_most_ordered_foods_chart(
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """Fetch top 5 food items by sales volume."""
    query = db.query(
        MenuItem.name.label("food_name"),
        func.sum(OrderItem.quantity).label("total_sold")
    ).join(OrderItem, MenuItem.id == OrderItem.menu_item_id).group_by(MenuItem.name).order_by(desc("total_sold")).limit(5).all()

    labels = [item.food_name for item in query]
    data = [int(item.total_sold) for item in query]

    if not labels:
        labels = ["Cheeseburger", "Veg Biryani", "Coke Can", "French Fries"]
        data = [0, 0, 0, 0]

    return {
        "labels": labels,
        "data": data
    }
