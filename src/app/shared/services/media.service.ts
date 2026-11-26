import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { MEDIA_SERVICE_URL } from '../constants/urls';
import { from, Observable, switchMap } from 'rxjs';
import { MediaSession } from '../models/media';
import { ListingKindService } from './product/listing-kind.service';
import { compressImages } from '../utils/compress-image';

@Injectable({
  providedIn: 'root',
})
export class MediaService {
  constructor(
    private http: HttpClient,
    private listingKind: ListingKindService,
  ) {}

  uploadProductImage(property_id: number | null, files: File[]): Observable<number> {
    const routes = this.listingKind.routes();
    const params = new HttpParams().append(routes.idParam, property_id?.toString() || '');

    // Phone photos are several MB each; shrink them first so uploads on mobile data stay quick.
    return from(compressImages(files)).pipe(
      switchMap((compressed) => {
        const formData: FormData = new FormData();
        compressed.forEach((file) => {
          formData.append('files', file);
        });
        return this.http.post<number>(`${MEDIA_SERVICE_URL}/v1/${routes.upload}`, formData, {
          params,
        });
      }),
    );
  }

  uploadUserAvatar(user_id: number, file: File): Observable<string> {
    const formData: FormData = new FormData();
    formData.append('file', file);
    const params = new HttpParams().append('user_id', user_id.toString());
    return this.http.post<string>(`${MEDIA_SERVICE_URL}/v1/upload-user-avatar`, formData, {
      params,
    });
  }

  createMediaSession(): Observable<MediaSession> {
    return this.http.post<MediaSession>(`${MEDIA_SERVICE_URL}/v1/session`, {});
  }
  checkSessionStatus(sessionId: string, token: string): Observable<any> {
    return this.http.get(`${MEDIA_SERVICE_URL}/v1/session/${sessionId}/status`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  }
}
