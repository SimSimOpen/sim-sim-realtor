import { ChangeDetectorRef, Component, EventEmitter, inject, Output, signal } from '@angular/core';
import { map, Observable, of, switchMap, tap } from 'rxjs';
import { ListingOwnerService } from '../../../shared/services/listing-owner.service';
import { ListingOwnerPicker } from '../listing-owner-picker';
import { UploadFromComputer } from '../upload-from-computer';
import { SelectMethod } from '../select-method';
import { UploadFromMobile } from '../upload-from-mobile';
import { CommonModule } from '@angular/common';
import { amenitiesList } from '../../../shared/common-functions';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ProductApiService } from '../../../shared/services/product/state/product-api.service';
import { OnlyNumbers } from '../../../shared/utils/only-numbers';
import { MoneyFormatDirective } from '../../../shared/utils/money-format.directive';
import { AreaFormatDirective } from '../../../shared/utils/area-format.directive ';
import { LocationService } from '../../../shared/services/location.service';
import { District, Place, Property, Region } from '../../../shared/models/properties';
import {
  ListingStatus,
  OccupancyStatus,
  OfferType,
  PropertyCategory,
  PropertyType,
} from '../../../shared/enums/PropertyStatus';
import { Common } from '../../../shared/common';
import { UploadedFiles } from '../uploaded-files';
import { RichTextEditor } from '../rich-text-editor';
import { ToastrService } from 'ngx-toastr';
import { ProductStateService } from '../../../shared/services/product/state/product-state.service';
import { YandexMapComponent } from '../yandex-map';
import { TranslatePipe } from '../../../shared/i18n/translate.pipe';
import { I18nService } from '../../../shared/i18n/i18n.service';
import { DISTRICT_CENTERS } from '../../../shared/constants/district-centers';

import { hasPrice } from '../../../shared/utils/price';
@Component({
  selector: 'app-add-edit-property',
  imports: [
    ListingOwnerPicker,
    UploadFromComputer,
    UploadFromMobile,
    SelectMethod,
    CommonModule,
    ReactiveFormsModule,
    OnlyNumbers,
    MoneyFormatDirective,
    AreaFormatDirective,
    UploadedFiles,
    RichTextEditor,
    YandexMapComponent,
    TranslatePipe,
  ],
  templateUrl: './add-edit-property.html',
  styleUrl: './add-edit-property.scss',
})
export class AddEditProperty {
  @Output() closeModal = new EventEmitter<void>();
  @Output() updateDatas = new EventEmitter<void>();

  private fb = inject(FormBuilder);
  private productApiService = inject(ProductApiService);
  private productStateService = inject(ProductStateService);
  private locationService = inject(LocationService);
  private ctr = inject(ChangeDetectorRef);
  public common = inject(Common);
  private toastr = inject(ToastrService);
  private i18n = inject(I18nService);

  editingProperty = this.productStateService.editingProperty;

  selectMethod: 'computer' | 'mobile' | '' = '';
  saving = false;
  private listingOwner = inject(ListingOwnerService);

  get photoCount(): number {
    return this.editingProperty()?.medias?.length ?? 0;
  }
  amenities = amenitiesList;
  regions: Region[] = [];
  offerTypes = Object.values(OfferType).reverse();
  categories = Object.values(PropertyCategory);
  types = Object.values(PropertyType);
  listingStatuses = Object.values(ListingStatus);
  occupancyStatuses = Object.values(OccupancyStatus);
  districts: { available: boolean; list: District[] } = {
    available: false,
    list: [],
  };
  isEditingProperty = false;
  places: { available: boolean; list: Place[] } = {
    available: false,
    list: [],
  };
  /** Center of the district picked in the form; pans the map without touching the marker. */
  readonly districtCenter = signal<{ lon: number; lat: number } | undefined>(undefined);
  /** "quarter, district, city" for the picked quarter; the map resolves it and zooms in. */
  readonly placeFocus = signal<string | undefined>(undefined);

  propertyForm: FormGroup = this.buildForm();

  ngOnInit() {
    const property = this.editingProperty();

    if (property) {
      this.fillForm(property);
      this.locationService.getRegions().subscribe({
        next: (regions) => {
          this.regions = regions;
          this.restoreLocation((property as any)?.location ?? []);
        },
      });
      this.isEditingProperty = true;
    } else {
      this.resetForm();
      this.selectMethod = '';
      this.fetchRegions();
      this.isEditingProperty = false;
    }
  }

  private buildForm() {
    return (this.propertyForm = this.fb.group({
      id: [null],
      title: [''],
      description: [''],
      price: [''],
      priceUzs: [''],
      numberOfRooms: [''],
      area: [''],
      floor: [''],
      totalFloors: [''],
      offerType: [OfferType.FOR_RENT],
      category: [PropertyCategory.RESIDENTIAL],
      type: [PropertyType.APARTMENT],
      listingStatus: [ListingStatus.DRAFT],
      occupancyStatus: [OccupancyStatus.AVAILABLE],
      location: this.fb.group({
        country: ['Uzbekistan'],
        region_id: [null],
        district_id: [null],
        place_id: [null],
        address: [''],
      }),
      address: [''],
      latitude: [null as number | null],
      longitude: [null as number | null],
      amenities: this.fb.group({
        parking: [false],
        garden: [false],
        swimmingPool: [false],
        gym: [false],
        security: [false],
        elevator: [false],
        washingMachine: [false],
        airConditioning: [false],
        internet: [false],
        refrigerator: [false],
        dishwasher: [false],
        microwave: [false],
        parkingSpace: [false],
        tv: [false],
        satellite: [false],
        furniture: [false],
      }),
    }));
  }
  onPicked(p: { latitude: number; longitude: number }) {
    this.propertyForm.patchValue({ latitude: p.latitude, longitude: p.longitude });
  }

  private fillForm(property: any): void {
    this.propertyForm.patchValue({
      id: property.id,
      title: property.title,
      description: property.description,
      price: property.price,
      priceUzs: property.priceUzs ?? '',
      numberOfRooms: property.numberOfRooms,
      area: property.area,
      floor: property.floor,
      totalFloors: property.totalFloors,
      offerType: property.offerType,
      category: property.category,
      type: property.type,
      listingStatus: property.listingStatus,
      occupancyStatus: property.occupancyStatus,
      latitude: property.latitude ?? null,
      longitude: property.longitude ?? null,
      location: {
        country: 'Uzbekistan',
        address: (property.location as any[])[3] || '',
      },
      amenities: {
        parking: property.amenities?.parking || false,
        garden: property.amenities?.garden || false,
        swimmingPool: property.amenities?.swimmingPool || false,
        gym: property.amenities?.gym || false,
        security: property.amenities?.security || false,
        elevator: property.amenities?.elevator || false,
        washingMachine: property.amenities?.washingMachine || false,
        airConditioning: property.amenities?.airConditioning || false,
        internet: property.amenities?.internet || false,
        refrigerator: property.amenities?.refrigerator || false,
        dishwasher: property.amenities?.dishwasher || false,
        microwave: property.amenities?.microwave || false,
        parkingSpace: property.amenities?.parkingSpace || false,
        tv: property.amenities?.tv || false,
        satellite: property.amenities?.satellite || false,
        furniture: property.amenities?.furniture || false,
      },
    });
  }

  get filteredOccupancyStatuses(): string[] {
    const offerType = this.propertyForm.get('offerType')?.value;

    return this.occupancyStatuses.filter((status) => {
      if (offerType === 'FOR_RENT' && status === 'SOLD') return false;
      if (offerType === 'FOR_SALE' && status === 'RENTED') return false;
      return true;
    });
  }

  resetForm(): void {
    this.propertyForm = this.buildForm();
    this.selectMethod = '';
    this.productStateService.clearEditing();
  }

  changeMethod(method: 'computer' | 'mobile' | '') {
    this.selectMethod = method;
  }

  fetchRegions() {
    this.locationService.getRegions().subscribe({
      next: (regions) => {
        this.regions = regions;
        this.selectOnlyRegion();
        this.ctr.detectChanges();
      },
      error: (error) => {
        console.error('Error fetching regions:', error);
      },
    });
  }

  private selectOnlyRegion() {
    if (this.regions.length !== 1) return;
    const regionId = this.regions[0].id;
    this.propertyForm.patchValue({ location: { region_id: regionId } });
    this.fetchDistricts(regionId);
  }

  onDistrictChange($event: Event) {
    const districtId = Number(($event.target as HTMLSelectElement).value);
    this.districtCenter.set(DISTRICT_CENTERS[districtId]);
    this.placeFocus.set(undefined);
    this.propertyForm.patchValue({ location: { place_id: null } });
    this.fetchPlaces(districtId);
  }

  onPlaceChange($event: Event) {
    const placeId = Number(($event.target as HTMLSelectElement).value);
    const place = this.places.list.find((p) => p.id === placeId);
    if (!place) return;
    const location = this.propertyForm.value.location;
    const district = this.districts.list.find((d) => d.id === location?.district_id);
    const region = this.regions.find((r) => r.id === location?.region_id);
    // Yandex resolves both the ru and uz spellings, so the UI language's names are fine here.
    this.placeFocus.set(
      [place.name_en, district?.name_en, region?.name_en].filter(Boolean).join(', '),
    );
  }

  /**
   * Reopening a listing (often a half-finished draft): the backend sends the location as names
   * ["region", "district", "place", "address"], blank where nothing was picked yet. Each level's
   * list is loaded from its parent even when the child is still blank, so a draft saved with only
   * a region still offers its districts.
   */
  private restoreLocation(saved: string[]) {
    const [regionName, districtName, placeName] = saved;
    const region =
      this.regions.find((r) => r.name_en === regionName) ??
      (this.regions.length === 1 ? this.regions[0] : undefined);
    if (!region) {
      this.ctr.detectChanges();
      return;
    }
    this.propertyForm.patchValue({ location: { region_id: region.id } });
    this.locationService.getDistrictsByRegion(region.id).subscribe({
      next: (districts) => {
        this.districts = { available: true, list: districts };
        const district = districtName
          ? districts.find((d) => d.name_en === districtName)
          : undefined;
        if (district) this.propertyForm.patchValue({ location: { district_id: district.id } });
        this.ctr.detectChanges();
        if (!district) return;
        this.locationService.getPlacesByDistrict(district.id).subscribe({
          next: (places) => {
            this.places = { available: true, list: places };
            const place = placeName ? places.find((p) => p.name_en === placeName) : undefined;
            if (place) this.propertyForm.patchValue({ location: { place_id: place.id } });
            this.ctr.detectChanges();
          },
          error: (error) => console.error('Error fetching places:', error),
        });
      },
      error: (error) => console.error('Error fetching districts:', error),
    });
  }

  /** A new region invalidates the district and place picked under the old one. */
  onRegionChange($event: Event) {
    const regionId = Number(($event.target as HTMLSelectElement).value);
    this.propertyForm.patchValue({ location: { district_id: null, place_id: null } });
    this.places = { available: false, list: [] };
    this.districtCenter.set(undefined);
    this.placeFocus.set(undefined);
    this.fetchDistricts(regionId);
  }

  fetchDistricts($event: any | number) {
    const regionId = typeof $event === 'number' ? $event : $event.target.value;
    return this.locationService.getDistrictsByRegion(regionId).subscribe({
      next: (districts) => {
        this.districts = { available: true, list: districts };
        this.ctr.detectChanges();
      },
      error: (error) => {
        console.error('Error fetching districts:', error);
      },
    });
  }

  fetchPlaces($event: any | number) {
    const districtId = typeof $event === 'number' ? $event : $event.target.value;
    return this.locationService.getPlacesByDistrict(districtId).subscribe({
      next: (places) => {
        this.places = { available: true, list: places };
        this.ctr.detectChanges();
      },
      error: (error) => {
        console.error('Error fetching places:', error);
      },
    });
  }

  uploadProperty(action: 'publish' | 'draft') {
    const areaValue = String(this.propertyForm.value.area ?? '').replace(/[^0-9.]/g, '');
    const priceValue = String(this.propertyForm.value.price ?? '').replace(/[^0-9.]/g, '');
    const priceUzsValue = String(this.propertyForm.value.priceUzs ?? '').replace(/[^0-9.]/g, '');
    this.propertyForm.patchValue({
      area: areaValue,
      price: priceValue,
      priceUzs: priceUzsValue,
    });
    if (action === 'draft') {
      this.propertyForm.patchValue({
        listingStatus: ListingStatus.DRAFT,
      });
      this.processUpload();
      return;
    }
    if (action === 'publish') {
      if (!hasPrice(this.propertyForm.value)) {
        this.toastr.error(this.i18n.t('price.needOne'), this.i18n.t('common.error'));
        return;
      }
      const id = this.editingProperty()?.id;
      if (!id) {
        this.toastr.error(this.i18n.t('addEdit.needPhotos'), this.i18n.t('common.error'));
        return;
      }
      this.productApiService.getMediaCount(id).subscribe({
        next: (count) => {
          if (count < 3) {
            this.toastr.error(this.i18n.t('addEdit.needPhotos'), this.i18n.t('common.error'), {
              timeOut: 3000,
            });
            return;
          }
          this.propertyForm.patchValue({
            listingStatus: ListingStatus.ACTIVE,
            occupancyStatus: OccupancyStatus.AVAILABLE,
          });
          this.processUpload();
        },
      });
    }
  }
  processUpload() {
    // The rich text editor emits "<p></p>" when nothing was typed; send an empty string instead
    // of storing tag-only markup.
    const description = String(this.propertyForm.value.description ?? '').trim();
    if (
      description &&
      !description
        .replace(/<[^>]*>/g, '')
        .replace(/&nbsp;/g, ' ')
        .trim()
    ) {
      this.propertyForm.patchValue({ description: '' });
    }
    if (this.saving) return;
    this.saving = true;
    this.ensureDraft()
      .pipe(
        switchMap((id) => {
          this.propertyForm.patchValue({ id });
          this.productStateService.updateEditing(this.propertyForm.value);
          return this.productApiService.updateProperty(this.propertyForm.value);
        }),
      )
      .subscribe({
        next: () => {
          this.saving = false;
          this.resetForm();
          this.closeModal.emit();
          this.updateDatas.emit();
        },
        error: (error) => {
          this.saving = false;
          console.error('Error uploading property:', error);
          this.toastr.error(this.i18n.t('upload.draftError'), this.i18n.t('common.error'));
          this.ctr.detectChanges();
        },
      });
  }

  getFullAddresForMap(): string {
    const location = this.propertyForm.value.location;
    const addressParts = [location.country];

    if (location.region_id) {
      const region = this.regions.find((r) => r.id === location.region_id);
      if (region) addressParts.push(region.name_en);
    }
    if (location.district_id && this.districts.available) {
      const district = this.districts.list.find((d) => d.id === location.district_id);
      if (district) addressParts.push(district.name_en);
    }
    if (location.place_id && this.places.available) {
      const place = this.places.list.find((p) => p.id === location.place_id);
      if (place) addressParts.push(place.name_en);
    }
    if (location.address) {
      addressParts.push(location.address);
    }
    return addressParts.join(', ');
  }

  onClose() {
    this.closeModal.emit();
  }
  /** The listing exists once a photo is uploaded; otherwise it is created on save. */
  private ensureDraft(): Observable<number> {
    const id = this.editingProperty()?.id;
    if (id) return of(id);
    return this.productApiService.createDraft(this.listingOwner.agentId()).pipe(
      tap((p) => this.productStateService.startEditing(p)),
      map((p) => p.id as number),
    );
  }
}
