import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterOutlet } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { ChangeDetectorRef } from '@angular/core';
import { CoverLetter } from '../model/coverLetter';
import { saveAs } from 'file-saver';
import { Role } from '../model/role';
import sampleRoles from '../testing/sampleRoles.json';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, FormsModule],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  protected readonly title = signal('cover-letter-generator');
  private cdr = inject(ChangeDetectorRef);
  
  // Http fields
  private http = inject(HttpClient);
  private coverLetterUrl = "http://localhost:4201/generateCoverLetter";
  private uploadFileUrl = "http://localhost:4201/uploadFile";
  private getCoverLettersUrl = "http://localhost:4201/getCoverLetters";  
  private searchForRoleUrl = "http://localhost:4201/searchForRole";
  private insertCompanyAppliedToUrl = "http://localhost:4201/insertCompanyAppliedTo";
  private deleteCompanyAppliedToUrl = "http://localhost:4201/deleteCompanyAppliedTo";
  private roleSearchSubscription?: Subscription;
  private generationSubscription?: Subscription;

  // Uploaded file selection fields
  public selectedCoverLetters: number[] = [];
  public coverLetters: CoverLetter[] = [];
  public cvs: CoverLetter[] = [];
  public previousCompanies = signal<string[]>([]);
  public selectedCv: number = -1;
  private isUploadedFileCv = false;
  public hasUploadedInvalidFile = signal(false);
  public roleTypeInput = signal('');
  public roleLocationInput = signal('');
  public remoteAllowed: boolean = true;
  public hybridAllowed: boolean = true;
  public inPersonAllowed: boolean = true;


  // Searching for roles fields
  public searchingForRole = signal(false); 
  public areRolesFound = signal(false);
  public coverLetterGenerated = signal(false);
  public rolesFound: Role[] = [];
  public currentRoleIndex = 0;
  public isMoreRoles = signal(true);
  public usingSampleData = signal(false);
  private rememberPassedRoles = false;

  // Cover Letter generation fields
  public acceptedRoles: Role[] = [];
  public passedRoles: Role[] = [];
  private coverLetterBlobs: Blob[]= [];
  private generatedCompanyNames: string[] = [];
  public generatingCoverLetters = signal(false);

  async ngOnInit() {
    await this.getCoverLetters();
    this.selectAllCoverLetters()
    this.cdr.detectChanges();
  }

  selectAllCoverLetters() {
    this.selectedCoverLetters = this.coverLetters.map(o => o.id);
  }

  reset() {
    this.roleSearchSubscription?.unsubscribe();
    this.generationSubscription?.unsubscribe();

    this.searchingForRole.set(false);
    this.areRolesFound.set(false);
    this.isMoreRoles.set(true);
    this.usingSampleData.set(false);
    this.coverLetterGenerated.set(false);
    this.generatingCoverLetters.set(false);

    this.rolesFound = [];
    this.currentRoleIndex = 0;
    this.acceptedRoles = [];
    this.passedRoles = [];
    this.coverLetterBlobs = [];
    this.generatedCompanyNames = [];
    this.rememberPassedRoles = false;

    this.selectAllCoverLetters();
    this.getCoverLetters();
    this.cdr.detectChanges();
  }
  
  populateTestData() {
    this.rolesFound = sampleRoles.roles;
    this.currentRoleIndex = 0;
    this.areRolesFound.set(true);
    this.searchingForRole.set(false);
    this.usingSampleData.set(true);
  }

  toggleRemoteAllowed() {
    this.remoteAllowed = this.remoteAllowed === false ? true : false;
  }

  toggleHybridAllowed() {
    this.hybridAllowed = this.hybridAllowed === false ? true : false;
  }

  toggleInPersonAllowed() {
    this.inPersonAllowed = this.inPersonAllowed === false ? true : false;
  }

  toggleIsCv() {
    this.isUploadedFileCv = this.isUploadedFileCv === false ? true : false;
  }

  toggleRememberPassedCompanies() {
    this.rememberPassedRoles = this.rememberPassedRoles === false ? true : false;
  }

  getCoverLetters() {
    this.cvs = [];
    this.coverLetters = [];
    this.http.get< { coverLetters: CoverLetter[], previousCompanies: string[] }>(this.getCoverLettersUrl)
        .subscribe(response => {
          for (const file of response.coverLetters) {
            if (file.isCv) {
              this.cvs.push(file);
            } else {
              this.coverLetters.push(file);
            }
          }
          this.previousCompanies.set(response.previousCompanies);
          this.coverLetters.sort((a, b) => a.id - b.id);
          this.cvs.sort((a, b) => a.id - b.id);
          this.cdr.detectChanges();
        });
  }

  selectCoverLetter(fileId: number) {
    if (this.selectedCoverLetters.includes(fileId)) {
      this.selectedCoverLetters.splice(this.selectedCoverLetters.indexOf(fileId), 1);
    } else {
      if (this.selectedCoverLetters.length < 16) {
        this.selectedCoverLetters.push(fileId);
      }
    }
  }

  clickSelectAllCoverLetters() {
    if (this.selectedCoverLetters.length === this.coverLetters.length) {
      this.selectedCoverLetters = [];
    } else {
      this.selectAllCoverLetters()
    }
  }

  selectCv(fileId: number) {
    if (this.selectedCv === fileId) {
      this.selectedCv = -1;
    } else {
      this.selectedCv = fileId;
    }
  }

  uploadFile(event: Event) {
    this.hasUploadedInvalidFile.set(false);
    console.log("UploadFile hit");
    const uploadElement = event.target as HTMLInputElement;
    let fileList: FileList | null = uploadElement.files;

    if (!fileList || fileList.length === 0) return;

    const file = fileList[0];
    const formData = new FormData();
    formData.append('file', file, file.name);
    formData.append('isCv', String(this.isUploadedFileCv));

    this.http.post<{ message: string }>(this.uploadFileUrl, formData)
      .subscribe(response => {
        console.log(response.message);
        if (response.message === 'Invalid') {
          this.hasUploadedInvalidFile.set(true);
        }
        this.getCoverLetters();
      });
  }

  insertPriorCompany(event: any) {
    const priorCompany = event.target.priorCompanyInput.value;
    if (priorCompany !== '') {
      this.insertCompany(priorCompany);
      event.target.priorCompanyInput.value = '';
    }
  }

  deletePriorCompany(companyToDelete: string) {
    this.http.post<{ body: string }>(this.deleteCompanyAppliedToUrl, { companyName: companyToDelete })
        .subscribe(response => {
            console.log(response.body);
            this.getCoverLetters();
        });
  }

  searchForRole() {
    this.searchingForRole.set(true);
    const inPersonRequirements = [
      this.remoteAllowed ? 'Remote' : '',
      this.hybridAllowed ? 'Hybrid' : '',
      this.inPersonAllowed ? 'In Person' : ''
    ].filter(Boolean);
    this.roleSearchSubscription = this.http.post<{ roles: Role[] }>(this.searchForRoleUrl, { roleType: this.roleTypeInput(), roleLocation: this.roleLocationInput(), inPersonRequirements: inPersonRequirements })
        .subscribe(response => {
          this.rolesFound = response.roles;
          this.currentRoleIndex = 0;

          this.areRolesFound.set(true);
          this.searchingForRole.set(false);
        });
  }

  passRole() {
    this.passedRoles.push(this.rolesFound[this.currentRoleIndex]);
    this.moveToNextRole();
  }

  acceptRole() {
    this.acceptedRoles.push(this.rolesFound[this.currentRoleIndex]);
    this.moveToNextRole();
  }

  moveToNextRole() {
    if (this.rolesFound.length > this.currentRoleIndex + 1) {
      this.currentRoleIndex++;
    } else {
      this.isMoreRoles.set(false);
    }
    this.cdr.detectChanges();
  }

  generateCoverLetter() {
    let coverLetterBodies: string[] = [];

    // Should be refactored to prevent nested loops
    for (const id of this.selectedCoverLetters) {
      for (const file of this.coverLetters) {
        if (file.id === id) {
          coverLetterBodies.push(file.text);
        }
      }
    }
    for (const file of this.cvs) {
      if (file.id === this.selectedCv) {
        coverLetterBodies.push(file.text);
      }
    }

    this.generatingCoverLetters.set(true);
    this.generationSubscription = this.http.post<{ files: string[], companyNames: string[] }>(this.coverLetterUrl, { files: coverLetterBodies, roles: this.acceptedRoles })
        .subscribe(response => {
            response.files.forEach(b64 => {
              const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
              this.coverLetterBlobs.push(new Blob([bytes], {
                  type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
              }));
          });
          this.generatedCompanyNames = response.companyNames;
          this.coverLetterGenerated.set(true);
          this.generatingCoverLetters.set(false);
        });
  }

  downloadCoverLetter() {
    let roleIndex = 0;
    for (const coverLetterBlob of this.coverLetterBlobs) {
      this.downloadFile(coverLetterBlob, this.generatedCompanyNames[roleIndex]);
      if (this.usingSampleData() === false) {
        this.insertCompany(this.generatedCompanyNames[roleIndex]);
      }
      roleIndex++;
    }
    if (this.rememberPassedRoles) {
      for (const company of this.passedRoles) {
        this.insertCompany(company.companyName);
      }
    }
  }

  insertCompany(company: string) {
    this.http.post<{ body: string }>(this.insertCompanyAppliedToUrl, { companyName: company })
        .subscribe(response => {
          console.log(response.body);
          this.getCoverLetters();
        });
  }

  downloadFile(fileBlob: Blob, companyName: string) {
    saveAs(fileBlob, companyName + ' Cover Letter.docx');
  }
}
