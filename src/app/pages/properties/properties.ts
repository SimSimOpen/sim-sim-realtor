import { PricePipe, PriceCurrencyToggle } from '../../shared/utils/price';
import { ChangeDetectorRef, Component, inject, signal } from '@angular/core';
import { finalize } from 'rxjs';
import { ActivatedRoute, Router } from '@angular/router';
import { BaseModalComponent } from '../../components/modal/baseModal';
import { ModalComponent } from '../../components/modal/modal.component';
import { ConfirmDelete } from '../../components/confirm-delete/confirm-delete';
import { AddEditProperty } from '../../components/add-edit-property-models/add-edit-property/add-edit-property';
import { PropertiesStats, Property, PropertyFilter } from '../../shared/models/properties';
import { ProductApiService } from '../../shared/services/product/state/product-api.service';
import { ToastrService } from 'ngx-toastr';
import { EnvironmentTs } from '../../environments/environment';
import { Common } from '../../shared/common';
import { PaginationService } from '../../shared/services/pagination.service';
import { CommonModule } from '@angular/common';
import { ListingStatus, PropertyType } from '../../shared/enums/PropertyStatus';
import { ViewProperty } from '../../components/view-property-models/view-property/view-property';
import { ProductStateService } from '../../shared/services/product/state/product-state.service';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { SearchAndFilterService } from '../../shared/services/search-and-filter.service';
import { TranslatePipe } from '../../shared/i18n/translate.pipe';
import { I18nService } from '../../shared/i18n/i18n.service';
import { AgentDirectoryService } from '../../shared/services/agent-directory.service';
import { ListingAgentCell } from '../../components/listing-agent-cell';
import { ListingKindService } from '../../shared/services/product/listing-kind.service';

@Component({
  selector: 'app-properties',
  imports: [
    PricePipe, PriceCurrencyToggle,
    ListingAgentCell,
    ModalComponent,
    ConfirmDelete,
    AddEditProperty,
    CommonModule,
    ViewProperty,
    FormsModule,
    TranslatePipe,
  ],
  templateUrl: './properties.html',
  styleUrl: './properties.scss',
  // providers: [PaginationService],
})
export class Properties extends BaseModalComponent {
  private agentDirectory = inject(AgentDirectoryService);
  /** Admins see every agent's listings, so their table names each listing's agent. */
  readonly showAgent = this.agentDirectory.showsAllListings();

  isAddEditPropertyModalVisible: boolean = false;
  isViewPropertyModalVisible: boolean = false;

  propertiesStats: PropertiesStats | null = null;

  searchTerm: string = '';

  private productApiService = inject(ProductApiService);
  public productStateService = inject(ProductStateService);
  private toast = inject(ToastrService);
  private i18n = inject(I18nService);
  public common = inject(Common);
  public pagination = inject(PaginationService);
  private ctr = inject(ChangeDetectorRef);
  public searchAndFilterService = inject(SearchAndFilterService);
  private listingKind = inject(ListingKindService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  ngOnInit() {
    this.agentDirectory.load();
    this.listingKind.kind.set('property');
    this.updateDataset();
    // Arriving from the dashboard's Add Product picker: open the add form straight away.
    if (this.route.snapshot.queryParamMap.get('new') === '1') {
      this.openAddPropertyModal();
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { new: null },
        replaceUrl: true,
      });
    }
  }

  updateDataset() {
    this.fetchAllProperties();
    this.fetchPropertiesStats();
  }

  fetchAllProperties() {
    this.productApiService
      .getAgentsProperties(this.pagination.page, this.pagination.size, this.pagination.sort)
      .subscribe({
        next: (properties) => {
          this.pagination.totalCounts = properties.totalElements;
          this.pagination.totalPages = properties.totalPages;
          this.common.convertPropertiesWithShortAddress(properties.content);
          this.ctr.detectChanges();
        },
        error: () => {
          this.toast.error(this.i18n.t('properties.loadError'), this.i18n.t('common.error'));
        },
      });
  }
  fetchPropertiesStats() {
    this.productApiService.getPropertiesStats().subscribe({
      next: (stats) => {
        this.propertiesStats = stats;
        this.ctr.detectChanges();
      },
      error: () => {
        this.toast.error(this.i18n.t('properties.statsError'), this.i18n.t('common.error'));
      },
    });
  }

  /** Listing waiting for the user to confirm its deletion; drives the confirm dialog. */
  pendingDelete = signal<Property | null>(null);
  isDeleting = signal(false);

  askDelete(property: Property) {
    this.pendingDelete.set(property);
  }

  cancelDelete() {
    if (!this.isDeleting()) this.pendingDelete.set(null);
  }

  confirmDelete() {
    const property = this.pendingDelete();
    if (property?.id == null || this.isDeleting()) return;
    this.isDeleting.set(true);
    this.productApiService
      .deleteProduct(property.id)
      .pipe(finalize(() => this.isDeleting.set(false)))
      .subscribe({
        next: () => {
          this.pendingDelete.set(null);
          this.toast.info(this.i18n.t('properties.deleted'), this.i18n.t('common.info'));
          this.fetchAllProperties();
          this.fetchPropertiesStats();
        },
        error: () => {
          this.toast.error(this.i18n.t('properties.deleteError'), this.i18n.t('common.error'));
        },
      });
  }

  getPropertiesCoverImage(property: Property) {
    var defaultPath = `${EnvironmentTs.MEDIA_URL}/real-estate-media/default/house.png`;
    if (property.medias && property.medias.length > 0) {
      const coverImage = property.medias.find((media) => media.isCoverImage === true);
      return coverImage ? coverImage.mediaUrl : defaultPath;
    }
    return defaultPath;
  }
  get isEditingProperty() {
    return this.productStateService.editingProperty() !== null;
  }

  openAddPropertyModal(): void {
    this.isAddEditPropertyModalVisible = true;
  }
  /** Back to the product-type picker this section was opened from. */
  backToProducts(): void {
    this.router.navigate(['/products']);
  }
  editProperty(property: Property): void {
    this.productStateService.startEditing(property);
    this.isAddEditPropertyModalVisible = true;
  }
  openViewPropertyModal(property: Property): void {
    this.productStateService.startEditing(property);
    this.isViewPropertyModalVisible = true;
  }
  override closeModal(): void {
    this.isAddEditPropertyModalVisible = false;
    this.isViewPropertyModalVisible = false;
    this.productStateService.clearEditing();
  }
  get paginationRange() {
    var from = this.pagination.page * this.pagination.size + 1;
    var to = this.pagination.size * (this.pagination.page + 1);
    var totalProperties =
      this.pagination.totalCounts > this.pagination.size ? this.pagination.totalCounts : 'all';
    return { from: from, to: to, total: totalProperties };
  }
  prevPage() {
    if (this.pagination.prevPage()) {
      if (this.searchAndFilterService.filterIsActive) {
        this.searchAndFilterService.filterProperties();
        return;
      }
      this.fetchAllProperties();
    }
  }
  nextPage() {
    if (this.pagination.nextPage()) {
      if (this.searchAndFilterService.filterIsActive) {
        this.searchAndFilterService.filterProperties();
        return;
      }
      this.fetchAllProperties();
    }
  }
  publishedDate(property: Property) {
    if (property.listingStatus == ListingStatus.ACTIVE) return property.dateListed;
    return '';
  }

  get allStatuses() {
    return Object.values(ListingStatus);
  }
  get allTypes() {
    return Object.values(PropertyType);
  }
  onSearch() {
    this.searchAndFilterService.onFilterChange('search', { target: { value: this.searchTerm } });
  }
}
