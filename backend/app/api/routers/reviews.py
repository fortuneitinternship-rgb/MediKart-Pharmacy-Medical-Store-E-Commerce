from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.database import get_db
from app.models.product import Product
from app.models.submission import ProductReview
from app.models.user import User
from app.schemas.submission import ProductReviewCreate, ProductReviewResponse

router = APIRouter(prefix="/api/reviews", tags=["Product Reviews"])


@router.get("", response_model=list[ProductReviewResponse])
def get_reviews(
    product_id: int | None = Query(default=None, ge=1),
    db: Session = Depends(get_db),
):
    query = db.query(ProductReview)
    if product_id is not None:
        query = query.filter(ProductReview.product_id == product_id)
    return query.order_by(ProductReview.created_at.desc()).all()


@router.post(
    "",
    response_model=ProductReviewResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_review(
    data: ProductReviewCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    product_name = data.product.strip()
    product_query = db.query(Product).filter(Product.is_active.is_(True))
    if data.product_id is not None:
        product_query = product_query.filter(Product.id == data.product_id)
    else:
        product_query = product_query.filter(Product.name == product_name)
    product = product_query.first()
    if product is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="An active product with this name was not found.",
        )
    product_name = product.name

    review = ProductReview(
        name=current_user.name,
        product=product_name,
        product_id=product.id,
        rating=data.rating,
        review=data.review.strip(),
        user_id=current_user.id,
    )
    db.add(review)
    db.flush()
    aggregates = (
        db.query(
            ProductReview.rating,
        )
        .filter(ProductReview.product_id == product.id)
        .all()
    )
    product.rating = sum(row.rating for row in aggregates) / len(aggregates)
    product.reviews = len(aggregates)
    db.commit()
    db.refresh(review)
    return review
