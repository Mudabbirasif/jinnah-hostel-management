# Entity Relationship Diagram

```mermaid
erDiagram
    USER ||--o{ BOOKING : makes
    ROOM ||--o{ BOOKING : "has beds booked in"
    BOOKING ||--o{ PAYMENT : "has monthly"
    USER ||--o{ PAYMENT : pays
    USER ||--o{ COMPLAINT : reports
    USER ||--o| REVIEW : writes
    ROOM ||--|{ BED : "embeds (A, B, C)"
    HOSTEL ||--o{ FACILITY : offers

    USER { string name string phone string password string role string cnic string university }
    ROOM { string label number floor number capacity number rentPerSeat }
    BED { string label string status ObjectId occupant ObjectId booking }
    BOOKING { string bookingRef string roomLabel string bed number rentPerMonth string status date startDate }
    PAYMENT { string receiptNo string month number amount string method string status }
    COMPLAINT { string ticketId string category string roomLabel string status string description }
    FACILITY { string name string icon string description boolean isActive }
    REVIEW { number rating string comment boolean approved }
    HOSTEL { string name number totalRooms number rentPerSeat object location }
```
