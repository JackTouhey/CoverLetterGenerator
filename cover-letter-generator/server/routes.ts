import express from 'express';
import { generateCoverLetter, searchForRoles, uploadFile } from './claudeController';
import { getCoverLetters, insertFile, getCompaniesAppliedTo, insertCompanyAppliedTo, deleteCompanyAppliedTo } from './databaseController';
import multer from 'multer';
import { buildDocumentsFromRoles } from './documentBuilder';
import { ExtractDocxContent, ExtractPdfContent } from './utils/fileStringExtraction';
import { roleSchema } from './utils/JSONSchemas';

export const routes = express.Router();
const multerUpload = multer({ storage: multer.memoryStorage() });

routes.get('/getCoverLetters', async (req, res) => {
    console.log("getting Cover Letters"); 
    const companiesAppliedTo: string[] = await getCompaniesAppliedTo();
    const coverLetters = await getCoverLetters();

    res.send( { coverLetters: coverLetters, previousCompanies: companiesAppliedTo} );
});

routes.post('/uploadFile', multerUpload.single('file'), async (req, res) => {
    if (req.file) {
        console.log('file type: ', req.file.mimetype);

        let fileText: string = '';
        let validFile = false;
        if (req.file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
            fileText = await ExtractDocxContent(req.file.buffer);
            validFile = true;
        } else if (req.file.mimetype === 'application/pdf') {
            validFile = true;
            fileText = await ExtractPdfContent(req.file.buffer);
        } 

        if (validFile) {
            fileText = fileText.trim();
            console.log('Char At 1: ' + fileText.charAt(1));
            console.log("Uploaded file text: " + fileText);

            const isCv = req.body.isCv === 'true';
            await insertFile(req.file.originalname, isCv, fileText);
            res.status(200).json({ message: req.file.originalname });
        } else {
            res.status(200).json({ message: 'Invalid' });
        }
    } else {
        res.status(200).json({ message: 'Invalid' });
    }
});

routes.post('/generateCoverLetter', async (req, res) => {
    const coverLetterBodies: string[] = req.body.files;
    const roles = req.body.roles;
    const generatedRoles = await generateCoverLetter(coverLetterBodies, roles);

    const docsAsBase64: String[] = [];
    let companyNames: String[] = [];
    for (const role of generatedRoles) {
        if (role.coverLetter !== undefined) {
            docsAsBase64.push(await buildDocumentsFromRoles(role.coverLetter));
            companyNames.push(role.companyName);
        }
    }

    res.status(200).json({ files: docsAsBase64, companyNames: companyNames });
});

routes.post('/searchForRole', async (req, res) => {
    const roleType = req.body.roleType !== '' ? req.body.roleType : 'Junior software development roles with string ties to Healthcare';
    const roleLocation = req.body.roleLocation !== '' ? req.body.roleLocation : 'In order of preference: 1. Sunshine Coast - Australia, 2. Brisbane - Australia, 3. Wellington - New Zealand';
    const companiesAppliedTo: string[] = await getCompaniesAppliedTo();
    // Should be validating inPersonrequirements first
    const response = await searchForRoles(roleType, roleLocation, req.body.inPersonRequirements, companiesAppliedTo);
    res.status(200).json({ roles: response });
});

routes.post('/insertCompanyAppliedTo', async (req, res) => {
    const companyName = req.body.companyName;
    await insertCompanyAppliedTo(companyName);
    res.status(200).json({ body: 'success' });
});

routes.post('/deleteCompanyAppliedTo', async (req, res) => {
    const companyName = req.body.companyName;
    await deleteCompanyAppliedTo(companyName);
    res.status(200).json({ body: 'success' });
});