from app.models.app_users import AppUser  # noqa: F401
from app.models.auth import Chief, FailedLoginAttempt, Session  # noqa: F401
from app.models.base import Base, TimestampMixin  # noqa: F401
from app.models.building import (  # noqa: F401
    Building,
    BuildingMaintenance,
    BuildingReport,
    InventoryItem,
    Room,
)
from app.models.employees import (  # noqa: F401
    Certification,
    Employee,
    Equipment,
    ManagerNote,
    MonthlyRating,
    Team,
)
from app.models.incidents import Incident  # noqa: F401
from app.models.intelligence import (  # noqa: F401
    AppliedSuggestion,
    IntelAlert,
    IntelIndicator,
    IntelRule,
    IntelligenceSettings,
    PatternSuggestion,
)
from app.models.transfers import TransferAction, TransferOrder  # noqa: F401
from app.models.maintenance import MaintenanceRecord  # noqa: F401
from app.models.inventory import (  # noqa: F401
    AirCylinder,
    AirCylinderCheck,
    CatalogItem,
    ConsumableItem,
    IncidentConsumption,
    InventoryEquipment,
)
from app.models.drills import Drill  # noqa: F401
from app.models.leaves import Leave  # noqa: F401
from app.models.proxies import Proxy  # noqa: F401
from app.models.roll_calls import RollCall  # noqa: F401
from app.models.takmeel import DailyTakmeel  # noqa: F401
from app.models.work_hours import WorkHoursSettings  # noqa: F401
from app.models.vehicles import (  # noqa: F401
    Vehicle,
    VehicleEquipment,
    VehicleInspection,
    VehicleMaintenance,
    VehicleTrip,
)
