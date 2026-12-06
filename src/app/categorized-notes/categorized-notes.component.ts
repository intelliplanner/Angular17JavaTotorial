import { Component, HostListener, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { environment } from '../../environments/environment';
import { HttpClient } from '@angular/common/http';
import { getAuthApiUrl } from '../auth-api-url';

interface FileOption {
  file: string;
  group: string;
}

@Component({
  selector: 'app-categorized-notes',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './categorized-notes.component.html',
  styleUrl: './categorized-notes.component.css'
})
export class CategorizedNotesComponent implements OnInit {
  selectedFile?: File;
  files: string[] = [];
  selected?: string;
  fileSearch = '';
  isDropdownOpen = false;
  activeOptionIndex = -1;
  currentUrl?: SafeResourceUrl;
  currentPdfUrl?: string;
  isPdfFullPage = false;
  recentFiles: string[] = [];
  jsonFilePath: string = environment.apiUrl;
  private RECENT_KEY = 'javaNotesRecentFiles';
  // private basePath: string = environment.production ? '/Angular17JavaTotorial' : '';
  selectedFileUrl?: SafeResourceUrl;
  showDialog = false;
  selectedCategory: string = '';   // dropdown selection
  newCategory: string = '';        // manual entry

  constructor(private sanitizer: DomSanitizer, private http: HttpClient) { }
  categories: string[] = [];
  filesByCategory: { [key: string]: string[] } = {};

  ngOnInit(): void {
    this.loadCategorizedFiles();
  }

  private loadCategorizedFiles(): void {
    this.http.get<{ [key: string]: string[] }>(
      'assets/json_files/categorized_topic.json'
    ).subscribe({
      next: (data) => {
        this.categories = Object.keys(data)
          .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
        this.filesByCategory = {};
        this.categories.forEach(category => {
          this.filesByCategory[category] = [...data[category]]
            .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
        });
        this.files = this.categories.flatMap(category => this.filesByCategory[category]);
        this.loadRecent();

        if (!this.selected && this.categories.length > 0) {
          this.selected = this.filesByCategory[this.categories[0]][0];
          const url = this.downloadUrl;
          if (url) {
            this.currentPdfUrl = url;
            this.currentUrl = this.sanitizer.bypassSecurityTrustResourceUrl(url);
            this.updateRecent(this.selected);
          }
        }
      },
      error: (err) => console.error('Failed to load categorized files manifest', err)
    });
  }

  openCategoryDialog() { this.showDialog = true; }
  closeDialog() {
    this.showDialog = false;
    this.newCategory = '';
    this.selectedCategory = '';
  }

  get downloadUrl(): string | null {
    if (!this.selected) return null;
    return `assets/javaNotesPdf/${encodeURIComponent(this.selected)}`;
  }

  private loadRecent(): void {
    try {
      const raw = localStorage.getItem(this.RECENT_KEY);
      if (raw) {
        const arr = JSON.parse(raw) as string[];
        this.recentFiles = (arr || []).filter(f => this.files.includes(f)).slice(0, 5);
      }
    } catch (e) {
      this.recentFiles = [];
    }
  }

  private updateRecent(file?: string): void {
    if (!file) return;
    this.recentFiles = this.recentFiles.filter(f => f !== file);
    this.recentFiles.unshift(file);
    this.recentFiles = this.recentFiles.slice(0, 5);
    try {
      localStorage.setItem(this.RECENT_KEY, JSON.stringify(this.recentFiles));
    } catch (e) {
      // ignore
    }
  }

  get otherFiles(): string[] {
    return this.files.filter(f => !this.recentFiles.includes(f));
  }

  get filteredOptions(): FileOption[] {
    const recent = this.filterFiles(this.recentFiles).map(file => ({ file, group: 'Recent' }));
    const categorized = this.categories.flatMap(category =>
      this.filterFiles(this.filesByCategory[category] || []).map(file => ({ file, group: category }))
    );
    return [...recent, ...categorized];
  }

  get activeOptionId(): string | null {
    return this.isDropdownOpen && this.filteredOptions[this.activeOptionIndex]
      ? `file-option-${this.activeOptionIndex}`
      : null;
  }

  openFileDropdown(): void {
    if (this.fileSearch === this.selected) this.fileSearch = '';
    this.isDropdownOpen = true;
    this.activeOptionIndex = -1;
  }

  closeFileDropdown(): void {
    this.isDropdownOpen = false;
  }

  onFileSearchChange(): void {
    this.isDropdownOpen = true;
    this.activeOptionIndex = -1;
  }

  handleFileSearchKeydown(event: KeyboardEvent): void {
    const optionCount = this.filteredOptions.length;
    if (event.key === 'Escape') {
      this.isDropdownOpen = false;
    } else if (event.key === 'ArrowDown' && optionCount) {
      event.preventDefault();
      this.isDropdownOpen = true;
      this.activeOptionIndex = Math.min(this.activeOptionIndex + 1, optionCount - 1);
    } else if (event.key === 'ArrowUp' && optionCount) {
      event.preventDefault();
      this.isDropdownOpen = true;
      this.activeOptionIndex = this.activeOptionIndex <= 0
        ? optionCount - 1
        : this.activeOptionIndex - 1;
    } else if (event.key === 'Enter' && this.isDropdownOpen && optionCount) {
      event.preventDefault();
      const activeOption = this.filteredOptions[this.activeOptionIndex];
      const exactMatch = this.filteredOptions.find(option =>
        option.file.toLocaleLowerCase() === this.fileSearch.trim().toLocaleLowerCase()
      );
      if (activeOption) this.selectFile(activeOption.file);
      else if (exactMatch) this.selectFile(exactMatch.file);
    }
  }

  selectFile(file: string): void {
    this.selected = file;
    this.fileSearch = file;
    this.isDropdownOpen = false;
  }

  selectFileFromPointer(event: PointerEvent, file: string): void {
    if (event.button !== 0) return;
    event.preventDefault();
    this.selectFile(file);
  }

  private filterFiles(files: string[]): string[] {
    const query = this.fileSearch.trim().toLocaleLowerCase();
    return files.filter(file => file.toLocaleLowerCase().includes(query));
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      const file = input.files[0];
      if (file.type !== 'application/pdf') {
        alert('Only PDF files are allowed!');
        return;
      }
      this.selectedFile = file;

      // Create a preview URL for the selected file
      const url = URL.createObjectURL(file);
      this.currentPdfUrl = url;
      this.currentUrl = this.sanitizer.bypassSecurityTrustResourceUrl(url);

    }
  }

  openSelected(): void {
    if (!this.selected) return;
    const url = this.downloadUrl || '';
    this.currentPdfUrl = url;
    this.currentUrl = this.sanitizer.bypassSecurityTrustResourceUrl(url);
    this.updateRecent(this.selected);

  }

  togglePdfFullPage(): void {
    if (this.currentUrl) {
      this.isPdfFullPage = !this.isPdfFullPage;
    }
  }

  closePdfFullPage(): void {
    this.isPdfFullPage = false;
  }

  @HostListener('document:keydown.escape')
  handleEscapeKey(): void {
    this.closePdfFullPage();
  }

  savePdf(): void {
    if (!this.selectedFile) return;

    const formData = new FormData();
    formData.append('pdfFile', this.selectedFile);

    let category = this.selectedCategory || this.newCategory.trim();
    
    if (category) {
      category = category.replace(/\s+/g, '_');
      formData.append('category', category);
    }

    
    this.http.post(`${getAuthApiUrl()}/uploadPdf`, formData, { withCredentials: true }).subscribe({
      next: () => {
        alert('PDF saved and categorized successfully!');
        this.closeDialog();
        // Refresh categories
        this.loadCategorizedFiles();
      },
      error: (err) => {
        console.error('Upload failed:', err);
        alert('Upload failed: ' + (err.message || JSON.stringify(err)));
      }
    });
  }

}
