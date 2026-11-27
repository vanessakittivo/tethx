use super::*;
use anchor_lang::{AccountDeserialize, InstructionData, ToAccountMetas};
use litesvm::LiteSVM;
use solana_sdk::{
    instruction::Instruction, signature::Keypair, signer::Signer, transaction::Transaction,
};

const FUNDS: u64 = 10_000_000_000;
const RECEIPT: [u8; 32] = [7; 32];
const METADATA: [u8; 32] = [9; 32];

fn pda(seeds: &[&[u8]]) -> Pubkey {
    Pubkey::find_program_address(seeds, &ID).0
}

fn ix(accounts: Vec<solana_sdk::instruction::AccountMeta>, data: Vec<u8>) -> Instruction {
    Instruction {
        program_id: ID,
        accounts,
        data,
    }
}

fn send(
    svm: &mut LiteSVM,
    payer: &Keypair,
    instruction: Instruction,
    signers: &[&Keypair],
) -> bool {
    // An identical retry needs a fresh blockhash to avoid signature replay.
    svm.expire_blockhash();
    let mut all = vec![payer];
    all.extend_from_slice(signers);
    let tx = Transaction::new_signed_with_payer(
        &[instruction],
        Some(&payer.pubkey()),
        &all,
        svm.latest_blockhash(),
    );
    svm.send_transaction(tx).is_ok()
}

fn state(svm: &LiteSVM, address: Pubkey) -> AssetReceipt {
    let account = svm.get_account(&address).expect("asset account");
    AssetReceipt::try_deserialize(&mut &account.data[..]).expect("asset data")
}

struct Fixture {
    svm: LiteSVM,
    admin: Keypair,
    issuer: Keypair,
    owner: Keypair,
    lender: Keypair,
    rival: Keypair,
    config: Pubkey,
    asset: Pubkey,
}

impl Fixture {
    fn new() -> Self {
        let mut svm = LiteSVM::new();
        svm.add_program(ID, include_bytes!("../../../target/deploy/tethx.so"))
            .unwrap();
        let admin = Keypair::new();
        let issuer = Keypair::new();
        let owner = Keypair::new();
        let lender = Keypair::new();
        let rival = Keypair::new();
        for key in [&admin, &issuer, &owner, &lender, &rival] {
            svm.airdrop(&key.pubkey(), FUNDS).unwrap();
        }
        let config = pda(&[b"protocol"]);
        let asset = pda(&[b"asset", issuer.pubkey().as_ref(), &RECEIPT]);
        Self {
            svm,
            admin,
            issuer,
            owner,
            lender,
            rival,
            config,
            asset,
        }
    }

    fn initialize(&mut self) -> bool {
        send(
            &mut self.svm,
            &self.admin,
            ix(
                crate::accounts::InitializeProtocol {
                    admin: self.admin.pubkey(),
                    config: self.config,
                    system_program: System::id(),
                }
                .to_account_metas(None),
                crate::instruction::InitializeProtocol {}.data(),
            ),
            &[],
        )
    }

    fn authorize_issuer(&mut self, issuer: Pubkey, admin: &Keypair) -> bool {
        send(
            &mut self.svm,
            admin,
            ix(
                crate::accounts::AuthorizeIssuer {
                    admin: admin.pubkey(),
                    config: self.config,
                    issuer,
                    issuer_record: pda(&[b"issuer", issuer.as_ref()]),
                    system_program: System::id(),
                }
                .to_account_metas(None),
                crate::instruction::AuthorizeIssuer {}.data(),
            ),
            &[],
        )
    }

    fn authorize_lender(&mut self, lender: Pubkey, admin: &Keypair) -> bool {
        send(
            &mut self.svm,
            admin,
            ix(
                crate::accounts::AuthorizeLender {
                    admin: admin.pubkey(),
                    config: self.config,
                    lender,
                    lender_record: pda(&[b"lender", lender.as_ref()]),
                    system_program: System::id(),
                }
                .to_account_metas(None),
                crate::instruction::AuthorizeLender {}.data(),
            ),
            &[],
        )
    }

    fn register(&mut self, issuer: &Keypair, record: Pubkey, asset: Pubkey) -> bool {
        send(
            &mut self.svm,
            issuer,
            ix(
                crate::accounts::RegisterAsset {
                    issuer: issuer.pubkey(),
                    issuer_record: record,
                    asset,
                    system_program: System::id(),
                }
                .to_account_metas(None),
                crate::instruction::RegisterAsset {
                    receipt_hash: RECEIPT,
                    owner: self.owner.pubkey(),
                    category: 1,
                    metadata_hash: METADATA,
                }
                .data(),
            ),
            &[],
        )
    }

    fn pledge(
        &mut self,
        owner: &Keypair,
        lender: &Keypair,
        lender_record: Pubkey,
        asset: Pubkey,
    ) -> bool {
        send(
            &mut self.svm,
            &self.admin,
            ix(
                crate::accounts::PledgeAsset {
                    owner: owner.pubkey(),
                    lender: lender.pubkey(),
                    lender_record,
                    asset,
                }
                .to_account_metas(None),
                crate::instruction::PledgeAsset {}.data(),
            ),
            &[owner, lender],
        )
    }

    fn release(&mut self, lender: &Keypair, asset: Pubkey, sequence: u64) -> bool {
        send(
            &mut self.svm,
            &self.admin,
            ix(
                crate::accounts::ReleasePledge {
                    lender: lender.pubkey(),
                    asset,
                }
                .to_account_metas(None),
                crate::instruction::ReleasePledge {
                    expected_sequence: sequence,
                }
                .data(),
            ),
            &[lender],
        )
    }

    fn redeem(&mut self, issuer: &Keypair, asset: Pubkey) -> bool {
        send(
            &mut self.svm,
            &self.admin,
            ix(
                crate::accounts::RedeemAsset {
                    issuer: issuer.pubkey(),
                    asset,
                }
                .to_account_metas(None),
                crate::instruction::RedeemAsset {}.data(),
            ),
            &[issuer],
        )
    }

    fn ready() -> Self {
        let mut f = Self::new();
        assert!(f.initialize());
        let issuer = copy(&f.issuer);
        let lender = copy(&f.lender);
        let asset = f.asset;
        let admin = copy(&f.admin);
        assert!(f.authorize_issuer(issuer.pubkey(), &admin));
        assert!(f.authorize_lender(lender.pubkey(), &admin));
        assert!(f.register(&issuer, pda(&[b"issuer", issuer.pubkey().as_ref()]), asset));
        f
    }
}

fn copy(key: &Keypair) -> Keypair {
    Keypair::new_from_array(key.to_bytes()[..32].try_into().unwrap())
}

#[test]
fn initialization_and_authority() {
    let mut f = Fixture::new();
    assert!(f.initialize());
    assert!(!f.initialize(), "config PDA cannot be initialized twice");
    let impostor = copy(&f.rival);
    let issuer_key = f.issuer.pubkey();
    assert!(!f.authorize_issuer(issuer_key, &impostor));
    let admin = copy(&f.admin);
    let issuer = copy(&f.issuer);
    assert!(f.authorize_issuer(issuer.pubkey(), &admin));
    assert!(!f.authorize_issuer(issuer.pubkey(), &admin));
}

#[test]
fn registration_requires_authorized_issuer_and_is_unique() {
    let mut f = Fixture::new();
    assert!(f.initialize());
    let asset = f.asset;
    let issuer = copy(&f.issuer);
    let record = pda(&[b"issuer", issuer.pubkey().as_ref()]);
    assert!(!f.register(&issuer, record, asset));
    let admin = copy(&f.admin);
    assert!(f.authorize_issuer(issuer.pubkey(), &admin));
    assert!(f.register(&issuer, record, asset));
    assert!(!f.register(&issuer, record, asset));
    let asset = state(&f.svm, f.asset);
    assert_eq!(asset.status, AssetStatus::Available);
    assert_eq!(asset.sequence, 0);
    assert_eq!(asset.owner, f.owner.pubkey());
    assert_eq!(asset.metadata_hash, METADATA);
}

#[test]
fn pledge_requires_both_signatures_and_authorized_lender() {
    let mut f = Fixture::ready();
    let asset = f.asset;
    let owner = copy(&f.owner);
    let lender = copy(&f.lender);
    let rival = copy(&f.rival);
    let record = pda(&[b"lender", lender.pubkey().as_ref()]);
    assert!(!f.pledge(&rival, &lender, record, asset));
    assert!(!f.pledge(
        &owner,
        &rival,
        pda(&[b"lender", rival.pubkey().as_ref()]),
        asset
    ));
    assert!(!f.pledge(
        &owner,
        &lender,
        pda(&[b"lender", rival.pubkey().as_ref()]),
        asset
    ));
    assert!(!f.pledge(
        &owner,
        &lender,
        record,
        pda(&[b"asset", rival.pubkey().as_ref(), &RECEIPT])
    ));
    let mut missing_owner = ix(
        crate::accounts::PledgeAsset {
            owner: owner.pubkey(),
            lender: lender.pubkey(),
            lender_record: record,
            asset,
        }
        .to_account_metas(None),
        crate::instruction::PledgeAsset {}.data(),
    );
    missing_owner.accounts[0].is_signer = false;
    assert!(!send(&mut f.svm, &f.admin, missing_owner, &[&lender]));
    let mut missing_lender = ix(
        crate::accounts::PledgeAsset {
            owner: owner.pubkey(),
            lender: lender.pubkey(),
            lender_record: record,
            asset,
        }
        .to_account_metas(None),
        crate::instruction::PledgeAsset {}.data(),
    );
    missing_lender.accounts[1].is_signer = false;
    assert!(!send(&mut f.svm, &f.admin, missing_lender, &[&owner]));
    assert!(f.pledge(&owner, &lender, record, asset));
    assert_eq!(state(&f.svm, f.asset).status, AssetStatus::Pledged);
    assert_eq!(state(&f.svm, f.asset).sequence, 1);
}

#[test]
fn competing_pledges_and_release_sequence() {
    let mut f = Fixture::ready();
    let asset = f.asset;
    let admin = copy(&f.admin);
    let rival = copy(&f.rival);
    assert!(f.authorize_lender(rival.pubkey(), &admin));
    let owner = copy(&f.owner);
    let lender = copy(&f.lender);
    let lender_record = pda(&[b"lender", lender.pubkey().as_ref()]);
    let rival_record = pda(&[b"lender", rival.pubkey().as_ref()]);
    assert!(f.pledge(&owner, &lender, lender_record, asset));
    assert!(!f.pledge(&owner, &rival, rival_record, asset));
    assert!(!f.release(&rival, asset, 1));
    assert!(!f.release(&admin, asset, 1));
    assert!(!f.release(&lender, asset, 0));
    let issuer = copy(&f.issuer);
    assert!(!f.redeem(&issuer, asset));
    assert!(f.release(&lender, asset, 1));
    assert!(f.pledge(&owner, &rival, rival_record, asset));
    assert!(!f.release(&rival, asset, 1));
    assert_eq!(state(&f.svm, f.asset).sequence, 2);
    assert!(f.release(&rival, asset, 2));
}

#[test]
fn same_blockhash_competing_pledges_have_one_winner() {
    let mut f = Fixture::ready();
    let admin = copy(&f.admin);
    let rival = copy(&f.rival);
    assert!(f.authorize_lender(rival.pubkey(), &admin));
    let owner = copy(&f.owner);
    let lender = copy(&f.lender);
    let make_ix = |lender_key: Pubkey| {
        ix(
            crate::accounts::PledgeAsset {
                owner: owner.pubkey(),
                lender: lender_key,
                lender_record: pda(&[b"lender", lender_key.as_ref()]),
                asset: f.asset,
            }
            .to_account_metas(None),
            crate::instruction::PledgeAsset {}.data(),
        )
    };
    let blockhash = f.svm.latest_blockhash();
    let first = Transaction::new_signed_with_payer(
        &[make_ix(lender.pubkey())],
        Some(&admin.pubkey()),
        &[&admin, &owner, &lender],
        blockhash,
    );
    let second = Transaction::new_signed_with_payer(
        &[make_ix(rival.pubkey())],
        Some(&admin.pubkey()),
        &[&admin, &owner, &rival],
        blockhash,
    );
    assert!(f.svm.send_transaction(first).is_ok());
    assert!(f.svm.send_transaction(second).is_err());
    let receipt = state(&f.svm, f.asset);
    assert_eq!(receipt.sequence, 1);
    assert_eq!(receipt.active_lender, lender.pubkey());
}

#[test]
fn redemption_is_terminal_and_custodian_only() {
    let mut f = Fixture::ready();
    let asset = f.asset;
    let rival = copy(&f.rival);
    assert!(!f.redeem(&rival, asset));
    let issuer = copy(&f.issuer);
    assert!(f.redeem(&issuer, asset));
    assert_eq!(state(&f.svm, f.asset).status, AssetStatus::Redeemed);
    let owner = copy(&f.owner);
    let lender = copy(&f.lender);
    assert!(!f.pledge(
        &owner,
        &lender,
        pda(&[b"lender", lender.pubkey().as_ref()]),
        asset
    ));
    assert!(!f.register(&issuer, pda(&[b"issuer", issuer.pubkey().as_ref()]), asset));
    assert!(!f.redeem(&issuer, asset));
}
